import { formatAffectedTests, suggestAffectedTests } from '../src/ops/test-affected.js';

let project = process.cwd();
const paths: string[] = [];
const values = process.argv.slice(2).filter((argument) => argument !== '--');
for (let index = 0; index < values.length; index += 1) {
  const argument = values[index];
  if (argument === '--project') {
    const value = values[index + 1];
    if (value === undefined) throw new Error('--project requires a path');
    project = value;
    index += 1;
    continue;
  }
  if (argument !== undefined) paths.push(argument);
}
const result = await suggestAffectedTests(project, paths);
process.stdout.write(`${formatAffectedTests(result)}\n`);
process.exitCode = result.exitCode;
