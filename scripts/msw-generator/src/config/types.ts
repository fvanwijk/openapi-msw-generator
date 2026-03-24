export interface GeneratorConfig {
  ignoreEndpoints?: EndpointIgnoreRule[];
  // Required
  openApiPath: string;
  tsTypesPath: string;

  // Optional
  baseUrl?: string;
  globalDelay?: boolean | number;
  clean?: boolean;
  force?: boolean;
  postHooks?: string[];
}

export interface ResolvedConfig {
  ignoreEndpoints: EndpointIgnoreRule[];
  openApiPath: string;
  tsTypesPath: string;
  baseUrl: string;
  globalDelay: boolean | number;
  clean: boolean;
  force: boolean;
  postHooks: string[];
}

export type EndpointIgnoreRule = { path: string; method?: string } | { tag: string };

export function resolveConfig(config: Partial<GeneratorConfig>): ResolvedConfig {
  if (!config.openApiPath) {
    throw new Error('openApiPath is required in config');
  }
  if (!config.tsTypesPath) {
    throw new Error('tsTypesPath is required in config');
  }

  return {
    baseUrl: config.baseUrl ?? '*',
    clean: config.clean ?? false,
    force: config.force ?? false,
    globalDelay: config.globalDelay ?? true,
    ignoreEndpoints: config.ignoreEndpoints ?? [],
    openApiPath: config.openApiPath,
    postHooks: config.postHooks ?? [],
    tsTypesPath: config.tsTypesPath,
  };
}
