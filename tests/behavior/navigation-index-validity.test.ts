import { describe, expect, it } from 'vitest';
import { validateContext } from '../../src/context/validate.js';
import { packagePath } from '../../src/utils/schema.js';

describe('navigation index validity', () => {
  it('validates the repository index against current source symbols and relations', async () => {
    const result = await validateContext(packagePath());

    expect(
      result.errors,
      'stale-index contract: navigation.json and navigation.md must match current source symbols and relations',
    ).toEqual([]);
    expect(result.valid, 'stale-index contract: context validation must succeed for the repository index').toBe(true);
  });
});
