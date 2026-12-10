import { describe, expect, it } from 'vitest';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { renderHost } from '../../src/install/render.js';
import { install } from '../../src/install/index.js';
import type { Profile } from '../../src/profile/index.js';
import { exists } from '../../src/utils/fs.js';
import { sha256 } from '../../src/utils/hash.js';
import { temporary } from '../helpers.js';

const fullProfile: Profile = {
  version: '1.0.0',
  agents: {
    scout: {
      codex: { model: 'gpt-5.6-mini', reasoning_effort: 'medium' },
      claude: { model: 'gateway/deepseek-v4.1-flash', reasoning_effort: 'medium' },
      opencode: { model: 'gateway/deepseek-v4.1-flash', reasoning_effort: 'high' },
      antigravity: { model: 'flash', reasoning_effort: 'high' },
    },
    implementer: {
      codex: { model: 'gpt-5.6-luna', reasoning_effort: 'high' },
      claude: { model: 'sonnet', reasoning_effort: 'high' },
      opencode: { model: 'gateway/deepseek-v4.1-flash', reasoning_effort: 'high' },
      antigravity: { model: 'inherit' },
    },
    reviewer: {
      codex: { model: 'gpt-5.6-luna', reasoning_effort: 'xhigh' },
      claude: { model: 'opus', reasoning_effort: 'max' },
      opencode: { model: 'gateway/glm-5.3-flash', reasoning_effort: 'max' },
      antigravity: { model: 'pro' },
    },
  },
};

function findFile(files: Array<{ relativePath: string; contents: string }>, relativePath: string): string {
  const match = files.find((file) => file.relativePath === relativePath);
  if (!match) throw new Error(`Missing rendered file: ${relativePath}`);
  return match.contents;
}

describe('tiered subagent rendering across all four hosts', () => {
  it('renders Codex TOML with model and model_reasoning_effort when profiled, and omits them without a profile', async () => {
    const withProfile = await renderHost('codex', fullProfile);
    expect(withProfile.map((file) => file.relativePath)).toEqual(['implementer.toml', 'reviewer.toml', 'scout.toml']);

    const scout = findFile(withProfile, 'scout.toml');
    expect(scout).toContain('name = "scout"');
    expect(scout).toContain('model = "gpt-5.6-mini"');
    expect(scout).toContain('model_reasoning_effort = "medium"');
    expect(scout).toContain('developer_instructions = ');

    const withoutProfile = await renderHost('codex');
    const defaultScout = findFile(withoutProfile, 'scout.toml');
    expect(defaultScout).toContain('name = "scout"');
    expect(defaultScout).not.toContain('model =');
    expect(defaultScout).not.toContain('model_reasoning_effort =');
  });

  it('renders Claude Code markdown with model, effort, and allowed-tools', async () => {
    const files = await renderHost('claude', fullProfile);
    const scout = findFile(files, 'scout.md');
    expect(scout).toContain('model: "gateway/deepseek-v4.1-flash"');
    expect(scout).toContain('effort: "medium"');
    expect(scout).toContain('name: scout');
    expect(scout).toContain('allowed-tools: [read, search, web]');
    expect(scout).not.toMatch(/^tools:/m);

    const reviewer = findFile(files, 'reviewer.md');
    expect(reviewer).toContain('model: "opus"');
    expect(reviewer).toContain('effort: "max"');
    expect(reviewer).toContain('allowed-tools: [read, search]');

    const withoutProfile = await renderHost('claude');
    expect(findFile(withoutProfile, 'scout.md')).not.toMatch(/^model:/m);
    expect(findFile(withoutProfile, 'scout.md')).not.toMatch(/^effort:/m);
  });

  it('renders OpenCode v2 with model, variant, deny-by-default permissions, env protection, and subagent deny, and supports v1 permission format', async () => {
    const v2 = await renderHost('opencode', fullProfile, { opencodeVersion: 'v2' });
    const wildcardDeny = '  - action: "*"\n    resource: "*"\n    effect: deny';
    const readAllow = '  - action: read\n    resource: "*"\n    effect: allow';
    const envAsk = '  - action: read\n    resource: "*.env"\n    effect: ask';
    const envWildcardAsk = '  - action: read\n    resource: "*.env.*"\n    effect: ask';
    const envExampleAllow = '  - action: read\n    resource: "*.env.example"\n    effect: allow';

    const scoutV2 = findFile(v2, 'scout.md');
    expect(scoutV2).toContain('model: "gateway/deepseek-v4.1-flash"');
    expect(scoutV2).toContain('variant: "high"');
    expect(scoutV2).not.toMatch(/^name:/m);
    expect(scoutV2).toContain('mode: subagent');
    expect(scoutV2).toContain('permissions:');
    expect(scoutV2.indexOf(wildcardDeny)).toBeGreaterThan(-1);
    expect(scoutV2.indexOf(wildcardDeny)).toBeLessThan(scoutV2.indexOf(readAllow));
    expect(scoutV2.indexOf(readAllow)).toBeLessThan(scoutV2.indexOf(envAsk));
    expect(scoutV2.indexOf(envAsk)).toBeLessThan(scoutV2.indexOf(envWildcardAsk));
    expect(scoutV2.indexOf(envWildcardAsk)).toBeLessThan(scoutV2.indexOf(envExampleAllow));
    expect(scoutV2).toContain('- action: glob');
    expect(scoutV2).toContain('- action: grep');
    expect(scoutV2).toContain('- action: websearch');
    expect(scoutV2).not.toContain('- action: edit');
    expect(scoutV2).not.toContain('- action: shell');
    expect(scoutV2).toContain('- action: subagent\n    resource: "*"\n    effect: deny');

    const reviewerV2 = findFile(v2, 'reviewer.md');
    expect(reviewerV2).toContain('model: "gateway/glm-5.3-flash"');
    expect(reviewerV2).toContain('variant: "max"');
    expect(reviewerV2).toContain(wildcardDeny);
    expect(reviewerV2).not.toContain('- action: edit');
    expect(reviewerV2).not.toContain('- action: shell');
    expect(reviewerV2).not.toContain('- action: webfetch');
    expect(reviewerV2).not.toContain('- action: websearch');

    const implementerV2 = findFile(v2, 'implementer.md');
    expect(implementerV2.indexOf(wildcardDeny)).toBeGreaterThan(-1);
    expect(implementerV2.indexOf(wildcardDeny)).toBeLessThan(implementerV2.indexOf(readAllow));
    expect(implementerV2).toContain('- action: edit\n    resource: "*"\n    effect: allow');
    expect(implementerV2).toContain('- action: shell\n    resource: "*"\n    effect: allow');
    expect(implementerV2).toContain('- action: subagent\n    resource: "*"\n    effect: deny');

    const v1 = await renderHost('opencode', fullProfile, { opencodeVersion: 'v1' });
    const implementerV1 = findFile(v1, 'implementer.md');
    expect(implementerV1).toContain('permission:\n');
    expect(implementerV1).toContain('  bash: allow');
    expect(implementerV1).toContain('  task: deny');
  });

  it('renders Antigravity markdown with tier model (omitting inherit), native tools, and never renders reasoning_effort', async () => {
    const files = await renderHost('antigravity', fullProfile);

    const scout = findFile(files, 'scout.md');
    expect(scout).toContain('name: scout');
    expect(scout).toContain('tools: [read_file, run_command, manage_task, search_web]');
    expect(scout).toContain('model: "flash"');
    expect(scout).toContain('subagent: true');
    expect(scout).toContain('mainAgent: false');
    expect(scout).toContain('commandExecutionPolicy: auto');
    expect(scout).not.toContain('reasoning_effort');
    expect(scout).not.toContain('invoke_subagent');

    const implementer = findFile(files, 'implementer.md');
    expect(implementer).not.toMatch(/^model:/m);
    expect(implementer).toContain('tools: [read_file, run_command, manage_task, edit_file, write_file]');

    const reviewer = findFile(files, 'reviewer.md');
    expect(reviewer).toContain('model: "pro"');
    expect(reviewer).toContain('tools: [read_file, run_command, manage_task]');
  });

  it('cleans up legacy owned role agent files during upgrade while installing the three tiered subagents', async () => {
    const home = await temporary('ai-workflow-upgrade-legacy-agents-');
    const legacyPath = join(home, '.codex/agents/backend.toml');
    const legacyContent = 'name = "backend"\n';
    await mkdir(join(home, '.codex/agents'), { recursive: true });
    await writeFile(legacyPath, legacyContent);
    await mkdir(join(home, '.config/ai-workflow'), { recursive: true });
    await writeFile(
      join(home, '.config/ai-workflow/install-manifest.json'),
      JSON.stringify({
        version: '0.2.0',
        installed_at: new Date(0).toISOString(),
        hosts: {
          codex: [{ path: '.codex/agents/backend.toml', digest: sha256(legacyContent), kind: 'file' }],
        },
      }),
    );

    const manifest = await install(['codex'], { home });
    expect(await exists(legacyPath)).toBe(false);
    expect(await exists(join(home, '.codex/agents/scout.toml'))).toBe(true);
    expect(await exists(join(home, '.codex/agents/implementer.toml'))).toBe(true);
    expect(await exists(join(home, '.codex/agents/reviewer.toml'))).toBe(true);
    expect(manifest.hosts.codex?.map((entry) => entry.path).sort()).toEqual([
      '.codex/agents/implementer.toml',
      '.codex/agents/reviewer.toml',
      '.codex/agents/scout.toml',
    ]);
    expect(await readFile(join(home, '.codex/agents/scout.toml'), 'utf8')).toContain('name = "scout"');
  });
});
