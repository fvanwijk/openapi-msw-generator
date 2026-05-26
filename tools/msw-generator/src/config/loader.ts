import { execFile } from 'child_process';
import { existsSync } from 'fs';
import { resolve } from 'path';
import { pathToFileURL } from 'url';
import { promisify } from 'util';

import type { GeneratorConfig, ResolvedConfig } from './types.js';
import { resolveConfig } from './types.js';

const execFileAsync = promisify(execFile);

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
    const configModuleUrl = pathToFileURL(resolvedPath).href;

    // If it's a TypeScript file, use tsx to execute it
    if (resolvedPath.endsWith('.ts')) {
      const { stdout } = await execFileAsync(
        'npx',
        [
          'tsx',
          '--eval',
          `import(process.env.CONFIG_PATH).then(m => console.log(JSON.stringify(m.default || m)))`,
        ],
        {
          cwd: process.cwd(),
          env: { ...process.env, CONFIG_PATH: configModuleUrl },
        },
      );
      fileConfig = JSON.parse(stdout.trim());
    } else {
      // Import JavaScript files directly
      const configModule = await import(configModuleUrl);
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
