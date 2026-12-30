import { describe, expect, it } from 'vitest';
import { buildNavigation } from '../../src/context/discovery/builder.js';
import { loadProjectConfig } from '../../src/context/discovery/project-config.js';
import { scanProject } from '../../src/context/discovery/scanner.js';
import { renderNavigation } from '../../src/context/navigation.js';
import { validateNavigationModel } from '../../src/context/validate.js';
import { packagePath } from '../../src/utils/schema.js';

describe('navigation index validity', () => {
  it('builds and validates the repository navigation model from current source files without requiring tracked .ai-workflow state', async () => {
    const root = packagePath();
    const facts = await scanProject(root);
    const configResult = await loadProjectConfig(root, facts.files);
    expect(configResult.errors).toEqual([]);

    const { index } = await buildNavigation(root, facts, configResult.config);
    const result = await validateNavigationModel(root, index);

    expect(
      result.errors,
      'navigation model contract: repository source symbols and relations must validate cleanly',
    ).toEqual([]);
    expect(result.valid, 'navigation model contract: context validation must succeed for the built model').toBe(true);
    expect(renderNavigation(index).trim().length).toBeGreaterThan(0);
  });
});
