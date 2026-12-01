import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';
import { packagePath } from '../../src/utils/schema.js';

const WORKFLOW_REVIEW_BLOB = '.ai-workflow/plans/20260101-example/reports/review/head-blobs/tests/behavior/planning-content.test.ts';
const SOURCE_FILE = 'src/cli.ts';

describe('ESLint workflow artifact ignores', () => {
  it('ignores workflow plan review artifacts without ignoring project sources', async () => {
    const eslint = new ESLint({ cwd: packagePath() });

    const artifactIgnored = await eslint.isPathIgnored(WORKFLOW_REVIEW_BLOB);
    expect(artifactIgnored, 'ESLint must ignore workflow plan review artifacts under .ai-workflow/plans/**').toBe(true);

    const sourceIgnored = await eslint.isPathIgnored(SOURCE_FILE);
    expect(sourceIgnored, 'ESLint must not ignore ordinary project source files').toBe(false);
  });
});
