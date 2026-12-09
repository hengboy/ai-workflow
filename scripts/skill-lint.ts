import { lintSkills } from '../src/ops/skill-lint.js';

const args = process.argv.slice(2).filter((arg) => arg !== '--');
const jsonMode = args.includes('--json');
const project = args.find((arg) => !arg.startsWith('--')) ?? process.cwd();

const result = await lintSkills(project);
if (jsonMode) {
  console.log(JSON.stringify(result, null, 2));
} else if (result.warnings.length === 0) {
  console.log('skill-lint: 0 warnings');
} else {
  for (const warning of result.warnings) {
    console.log(`[${warning.code}] ${warning.path}: ${warning.message}`);
  }
}
process.exitCode = 0;
