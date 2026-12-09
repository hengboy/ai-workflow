import { readdir, readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseMarkdown } from '../utils/frontmatter.js';

export type SkillLintWarningCode =
  | 'skill-description-missing-trigger'
  | 'skill-structure-flat';

export interface SkillLintWarning {
  code: SkillLintWarningCode;
  path: string;
  message: string;
}

export interface SkillLintResult {
  valid: true;
  warnings: SkillLintWarning[];
}

const TRIGGER_PATTERN = /Use (?:for|when|at)\b/;
const MAX_FLAT_LINES = 200;

async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Advisory lint over shipped skill templates under `templates/skills/<name>/SKILL.md`.
 * Reports missing trigger clauses and flat >200-line skills without `references/`.
 * Read-only, writes no file, and never changes workflow phase authorization or exit semantics.
 */
export async function lintSkills(project: string): Promise<SkillLintResult> {
  const skillsRoot = resolve(project, 'templates', 'skills');
  const entries = (await readdir(skillsRoot, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  const warnings: SkillLintWarning[] = [];

  for (const name of entries) {
    const skillDir = join(skillsRoot, name);
    const skillPath = join(skillDir, 'SKILL.md');
    let contents: string;
    try {
      contents = await readFile(skillPath, 'utf8');
    } catch {
      continue;
    }

    const parsed = parseMarkdown(contents);
    const description = typeof parsed.attributes.description === 'string' ? parsed.attributes.description : '';
    if (!TRIGGER_PATTERN.test(description)) {
      warnings.push({
        code: 'skill-description-missing-trigger',
        path: skillPath,
        message: `Skill "${name}" description must contain a trigger phrase matching /Use (for|when|at)\\b/.`,
      });
    }

    const lineCount = contents.split(/\r?\n/).length;
    const hasReferences = await isDirectory(join(skillDir, 'references'));
    if (lineCount > MAX_FLAT_LINES && !hasReferences) {
      warnings.push({
        code: 'skill-structure-flat',
        path: skillPath,
        message: `Skill "${name}" has ${lineCount} lines (> ${MAX_FLAT_LINES}) without a references/ directory.`,
      });
    }
  }

  warnings.sort((left, right) => left.path.localeCompare(right.path) || left.code.localeCompare(right.code));
  return { valid: true, warnings };
}
