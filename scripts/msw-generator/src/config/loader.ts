import { exec } from 'child_process';
import { existsSync } from 'fs';
import { resolve } from 'path';
import { pathToFileURL } from 'url';
import { promisify } from 'util';

import type { GeneratorConfig, ResolvedConfig } from './types.js';
import { resolveConfig } from './types.js';

const execAsync = promisify(exec);

export async function loadConfig(
  configPath: string = './msw-generator.config.ts',
  cliOverrides: Partial<GeneratorConfig> = {},
): Promise<ResolvedConfig> {
  const resolvedPath = resolve(process.cwd(), configPath);

  if (!existsSync(resolvedPath)) {
    throw new Error(`Config file not found: ${resolvedPath}`);
  }

  try {
    let fileConfig: Partial<GeneratorConfig>;

    // If it's a TypeScript file, use tsx to execute it
    if (resolvedPath.endsWith('.ts')) {
      const { stdout } = await execAsync(
        `npx tsx --eval "import('${resolvedPath}').then(m => console.log(JSON.stringify(m.default || m)))"`,
        { cwd: process.cwd() },
      );
      fileConfig = JSON.parse(stdout.trim());
    } else {
      // Import JavaScript files directly
      const configModule = await import(pathToFileURL(resolvedPath).href);
      fileConfig = configModule.default || configModule;
    }

    // Merge file config with CLI overrides
    const mergedConfig = {
      ...fileConfig,
      ...cliOverrides,
      // Merge arrays specially
      postHooks: [...(fileConfig.postHooks || []), ...(cliOverrides.postHooks || [])],
    };

    return resolveConfig(mergedConfig);
  } catch (error) {
    throw new Error(`Failed to load config from ${resolvedPath}: ${error}`);
  }
}
