import { verifyChanged } from '../src/ops/verify-changed.js';

const paths = process.argv.slice(2).filter((arg) => arg !== '--');
const result = await verifyChanged(process.cwd(), paths);
console.log(result.report);
process.exitCode = result.exitCode;
