import { existsSync } from 'fs';
import { resolve } from 'path';
import { pathToFileURL } from 'url';

import { tsImport } from 'tsx/esm/api';

import type { GeneratorConfig, ResolvedConfig } from './types.js';
import { resolveConfig } from './types.js';

export async function loadConfig(
  configPath: string = './msw-generator.config.ts',
  cliOverrides: Partial<GeneratorConfig> = {},
): Promise<ResolvedConfig> {
  const resolvedPath = resolve(process.cwd(), configPath);

  if (!existsSync(resolvedPath)) {
    throw new Error(`Config file not found: ${resolvedPath}`);
  }

  try {
    const configModuleUrl = pathToFileURL(resolvedPath).href;
    const configModule = resolvedPath.endsWith('.ts')
      ? await tsImport(configModuleUrl, import.meta.url)
      : await import(configModuleUrl);
    const exported = configModule.default || configModule;
    // TS configs in a CommonJS project wrap the default export twice
    const fileConfig: Partial<GeneratorConfig> = exported.default || exported;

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
