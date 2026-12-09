import { readFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { packagePath } from '../utils/schema.js';

export interface RenderedFile { relativePath: string; contents: string }

async function filesRecursively(root: string): Promise<string[]> {
  const names = await readdir(root, { withFileTypes: true });
  const result: string[] = [];
  for (const name of names) {
    const path = join(root, name.name);
    if (name.isDirectory()) result.push(...await filesRecursively(path));
    else result.push(path);
  }
  return result;
}

/** Render all shipped host-neutral skills from `templates/skills/**`. */
export async function renderSkills(): Promise<RenderedFile[]> {
  const skillRoot = packagePath('templates', 'skills');
  const files: RenderedFile[] = [];
  for (const path of await filesRecursively(skillRoot)) {
    const relativePath = relative(skillRoot, path);
    const contents = await readFile(path, 'utf8');
    files.push({ relativePath, contents });
  }
  return files;
}
