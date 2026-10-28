/**
 * Tests for build configuration, relative paths, and index.html assets.
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

describe('Build and asset path configuration', () => {
  const rootDir = path.resolve(process.cwd());

  it('vite.config.ts configures base as relative "./"', () => {
    const configPath = path.join(rootDir, 'vite.config.ts');
    expect(fs.existsSync(configPath)).toBe(true);

    const configContent = fs.readFileSync(configPath, 'utf-8');
    expect(configContent).toContain("base: './'");
  });

  it('index.html uses relative paths and valid favicon', () => {
    const indexPath = path.join(rootDir, 'index.html');
    expect(fs.existsSync(indexPath)).toBe(true);

    const indexContent = fs.readFileSync(indexPath, 'utf-8');

    // Must not use absolute /vite.svg
    expect(indexContent).not.toContain('href="/vite.svg"');
    // Must use ./favicon.svg
    expect(indexContent).toContain('href="./favicon.svg"');

    // Must not use absolute /src/main.ts
    expect(indexContent).not.toContain('src="/src/main.ts"');
    // Must use ./src/main.ts
    expect(indexContent).toContain('src="./src/main.ts"');

    // External link must have rel="noopener noreferrer"
    expect(indexContent).toContain('rel="noopener noreferrer"');
  });

  it('dead starter template files are removed', () => {
    expect(fs.existsSync(path.join(rootDir, 'src', 'counter.ts'))).toBe(false);
    expect(fs.existsSync(path.join(rootDir, 'src', 'assets'))).toBe(false);
  });
});
