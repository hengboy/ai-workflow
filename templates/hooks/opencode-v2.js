import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';

const executable = '__AI_WORKFLOW_NODE__';
const cli = '__AI_WORKFLOW_CLI__';
const noticeLimit = 2000;

async function adoptedRoot(directory) {
  let root = resolve(directory);
  while (true) {
    try { await stat(join(root, '.ai-workflow')); return root; } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error;
    }
    const parent = dirname(root);
    if (parent === root) return undefined;
    root = parent;
  }
}

async function directoryExists(path) {
  try { return (await stat(path)).isDirectory(); } catch { return false; }
}

/** Main checkout root for a linked worktree, read from its `.git` file before the checkout disappears. */
async function mainWorktreeRoot(directory) {
  try {
    const git = join(directory, '.git');
    const info = await stat(git);
    if (info.isDirectory()) return resolve(directory);
    if (!info.isFile()) return undefined;
    const text = await readFile(git, 'utf8');
    const match = /^gitdir:\s*(.+)\s*$/m.exec(text);
    if (!match) return undefined;
    const gitdir = resolve(directory, match[1]);
    const marker = '/.git/worktrees/';
    const index = gitdir.lastIndexOf(marker);
    if (index === -1) return undefined;
    return gitdir.slice(0, index) || undefined;
  } catch {
    return undefined;
  }
}

async function moveSession(ctx, sessionID, directory) {
  if (!(await directoryExists(directory))) return false;
  try {
    await ctx.session.move({ sessionID, directory, delivery: 'steer' });
    return true;
  } catch (error) {
    console.error(`ai-workflow session move failed: ${error?.message ?? error}`);
    return false;
  }
}

function removesSessionWorktree(command, directory) {
  if (typeof command !== 'string' || !directory) return false;
  return /\bworktree\b[\s\S]*\bremove\b/.test(command) && command.includes(directory);
}

function invokeHook(input) {
  return new Promise((resolveResult, reject) => {
    const child = spawn(executable, [cli, 'sync-hook', '--host', 'opencode'], { cwd: input.cwd });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', reject);
    child.stdin.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) { reject(new Error(`ai-workflow sync-hook failed (${code}): ${stderr}`)); return; }
      try {
        const result = JSON.parse(stdout);
        if (!['allow', 'deny', 'skip'].includes(result.decision) || typeof result.project !== 'string' || typeof result.context !== 'string') throw new Error('Invalid ai-workflow gate result');
        resolveResult(result);
      } catch (error) { reject(error); }
    });
    child.stdin.end(JSON.stringify(input));
  });
}

/** Exact bytes of a contract file, fingerprinted as the gate's `sha256:<hex>` reference. */
function digestBytes(bytes) {
  return `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
}

/** A notice is distinct when either its decision or its context differs from the last push. */
function noticeSignature(result) {
  return `${result.decision}\n${result.context}`;
}

export default {
  id: 'ai-workflow.sync',
  async setup(ctx) {
    const results = new Map();
    const directories = new Map();
    const mainRoots = new Map();
    const authorityDigests = new Map();
    const starts = new Map();
    const notices = new Map();
    const controller = new AbortController();

    async function lookup(id) {
      const session = await ctx.session.get({ sessionID: id });
      // V2 carries the directory under `location`; the normalized result keeps every downstream
      // `session.directory` read and the parent walk on one shape.
      const directory = session?.location?.directory;
      if (typeof directory !== 'string' || !directory) throw new Error(`Cannot resolve the actual OpenCode session directory: ${id}`);
      return { id, parentID: session.parentID, directory };
    }

    async function synchronize(sessionID, event, toolName, toolInput) {
      const session = await lookup(sessionID);
      let directory = session.directory;
      if (await directoryExists(directory)) {
        const mainRoot = await mainWorktreeRoot(directory);
        if (mainRoot) mainRoots.set(sessionID, mainRoot);
      } else {
        const fallback = mainRoots.get(sessionID);
        if (fallback && await directoryExists(fallback)) {
          if (await moveSession(ctx, sessionID, fallback)) {
            try { directory = (await lookup(sessionID)).directory; } catch { directory = fallback; }
          } else {
            directory = fallback;
          }
        } else {
          return {
            decision: 'allow',
            project: '',
            context: '',
            exemption: { reason: 'session_directory_missing' },
          };
        }
      }
      const root = await adoptedRoot(directory);
      let owner = session;
      while (root && owner.parentID) {
        const parent = await lookup(owner.parentID);
        if (await adoptedRoot(parent.directory) !== root) break;
        owner = parent;
      }
      const shared = owner.id !== session.id;
      const hookEvent = shared ? 'PreToolUse' : event === 'UserPromptSubmit' ? event : starts.has(sessionID) || !results.has(sessionID) ? 'SessionStart' : event;
      const result = await invokeHook({
        cwd: directory,
        session_id: owner.id,
        hook_event_name: hookEvent,
        ...(hookEvent === 'SessionStart' ? { source: starts.get(sessionID) ?? 'resume' } : {}),
        ...(toolName === undefined ? {} : { tool_name: toolName, tool_input: toolInput }),
      });
      const previous = results.get(sessionID);
      directories.set(sessionID, directory);
      if (result.exemption !== undefined) return result;
      results.set(sessionID, result);
      starts.delete(sessionID);
      if (result.decision === 'deny' || (result.report?.warnings.length && previous?.context !== result.context)) {
        // The server plugin API has no TUI toast, so the notice stays a bounded diagnostic line.
        const notice = result.context.length > noticeLimit ? `${result.context.slice(0, noticeLimit)}...` : result.context;
        console.error(`ai-workflow synchronization: ${notice}`);
      }
      return result;
    }

    function rememberAuthority(sessionID, project, digest) {
      const roots = authorityDigests.get(sessionID) ?? new Map();
      roots.set(project, digest);
      authorityDigests.set(sessionID, roots);
    }

    function contractTarget(sessionID, args) {
      // OpenCode 2.x names the read argument `path`; older hosts use `filePath`.
      const argument = args.path ?? args.filePath;
      if (typeof argument !== 'string') return undefined;
      const path = resolve(directories.get(sessionID), argument);
      if (basename(path) !== 'AGENTS.md' || basename(dirname(path)) !== '.ai-workflow') return undefined;
      return { root: dirname(dirname(path)), path };
    }

    /** The read gate is satisfied only by the current on-disk bytes matching the stored reference. */
    async function authoritySatisfied(sessionID, project, reference) {
      const stored = authorityDigests.get(sessionID)?.get(project);
      if (stored === undefined || stored !== reference.digest) return false;
      try {
        return digestBytes(await readFile(reference.path)) === reference.digest;
      } catch {
        return false;
      }
    }

    function bindingFields(...sources) {
      const fields = {};
      for (const source of sources) {
        if (!source || typeof source !== 'object') continue;
        if (fields.parent_session_id === undefined && typeof source.parentID === 'string') fields.parent_session_id = source.parentID;
        if (fields.role === undefined && typeof source.role === 'string') fields.role = source.role;
        if (fields.model === undefined && typeof source.model === 'string') fields.model = source.model;
        if (fields.model === undefined && typeof source.model?.id === 'string') fields.model = source.model.id;
        if (fields.tokens === undefined && typeof source.tokens === 'number') fields.tokens = source.tokens;
        if (fields.cost === undefined && typeof source.cost === 'number') fields.cost = source.cost;
      }
      return fields;
    }

    // The recorder is spawned detached from the gate path: it never blocks the host and every
    // spawn, stream or exit problem is swallowed so recording cannot break a session.
    async function recordSession(type, sessionID, extra = {}) {
      if (typeof sessionID !== 'string' || !sessionID) return;
      let cwd = directories.get(sessionID);
      if (!cwd) {
        try { cwd = (await lookup(sessionID)).directory; } catch { return; }
      }
      if (!(await directoryExists(cwd))) {
        const fallback = mainRoots.get(sessionID);
        if (!fallback || !(await directoryExists(fallback))) return;
        cwd = fallback;
      }
      directories.set(sessionID, cwd);
      const child = spawn(executable, [cli, 'execution', 'record', '--host', 'opencode'], { cwd });
      child.on('error', () => {});
      child.stdin.on('error', () => {});
      child.stdin.end(JSON.stringify({ event: type, cwd, session_id: sessionID, ...extra }));
    }

    void (async () => {
      for await (const event of ctx.event.subscribe({ signal: controller.signal })) {
        if (event.type === 'server.connected') {
          results.clear();
          directories.clear();
          mainRoots.clear();
          authorityDigests.clear();
          starts.clear();
          notices.clear();
        } else if (event.type === 'session.created') {
          starts.set(event.data.sessionID, 'startup');
          authorityDigests.delete(event.data.sessionID);
          notices.delete(event.data.sessionID);
          void recordSession('session.created', event.data.sessionID, bindingFields(event.data.info, event.data.session, event.data)).catch(() => {});
        } else if (event.type === 'session.compaction.ended') {
          starts.set(event.data.sessionID, 'compact');
          authorityDigests.delete(event.data.sessionID);
          notices.delete(event.data.sessionID);
        } else if (event.type === 'session.deleted') {
          void recordSession('session.deleted', event.data.sessionID).catch(() => {});
          results.delete(event.data.sessionID);
          directories.delete(event.data.sessionID);
          mainRoots.delete(event.data.sessionID);
          authorityDigests.delete(event.data.sessionID);
          starts.delete(event.data.sessionID);
          notices.delete(event.data.sessionID);
        } else if (event.type === 'session.execution.failed') {
          void recordSession('session.error', event.data.sessionID).catch(() => {});
        }
      }
    })();

    await ctx.session.hook('prompt', async (event) => {
      await synchronize(event.sessionID, 'UserPromptSubmit');
    });

    await ctx.session.hook('context', async (event) => {
      if (!event.sessionID) return;
      const result = await synchronize(event.sessionID, 'PreToolUse');
      if (result.exemption !== undefined) return;
      const signature = noticeSignature(result);
      if (notices.get(event.sessionID) !== signature) {
        event.system.push({ type: 'text', text: result.context });
        notices.set(event.sessionID, signature);
      }
    });

    await ctx.tool.hook('execute.before', async (event) => {
      const result = await synchronize(event.sessionID, 'PreToolUse', event.tool, event.input);
      if (result.decision === 'deny') throw new Error(result.context);
      const reference = result.authority_ref;
      if (reference !== undefined && result.exemption === undefined && !(await authoritySatisfied(event.sessionID, result.project, reference))) {
        throw new Error(`${result.context}\nRead ${reference.path} before ordinary project work continues.`);
      }
      const command = event.input?.command;
      if (typeof command === 'string') {
        const session = await lookup(event.sessionID).catch(() => undefined);
        const current = session?.directory ?? directories.get(event.sessionID);
        if (removesSessionWorktree(command, current)) {
          const mainRoot = await mainWorktreeRoot(current);
          if (mainRoot && await moveSession(ctx, event.sessionID, mainRoot)) {
            directories.set(event.sessionID, mainRoot);
            mainRoots.set(event.sessionID, mainRoot);
          }
        }
      }
    });

    await ctx.tool.hook('execute.after', async (event) => {
      if (event.tool !== 'read') return;
      if (event.status !== undefined && event.status !== 'completed') return;
      const session = await lookup(event.sessionID);
      directories.set(event.sessionID, session.directory);
      const target = contractTarget(event.sessionID, event.input);
      if (target === undefined) return;
      const bytes = await readFile(target.path).catch(() => undefined);
      if (bytes !== undefined) rememberAuthority(event.sessionID, target.root, digestBytes(bytes));
    });

    return () => controller.abort();
  },
};
