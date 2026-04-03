import commandLineArgs from 'command-line-args';
import commandLineUsage from 'command-line-usage';

import type { GeneratorConfig } from './config/types.js';

export interface CLIOptions {
  config?: string;
  openApiPath?: string;
  tsTypesPath?: string;
  outputPath?: string;
  baseUrl?: string;
  globalDelay?: string;
  clean?: boolean;
  force?: boolean;
  postHook?: string[];
  help?: boolean;
}

const optionDefinitions = [
  {
    description: 'Path to config file (default: ./msw-generator.config.ts)',
    name: 'config',
    type: String,
  },
  {
    description: 'Path to OpenAPI specification file',
    name: 'openApiPath',
    type: String,
  },
  {
    description: 'Path to generated TypeScript types file',
    name: 'tsTypesPath',
    type: String,
  },
  {
    description: 'Root output path for generated and config files (default: "src/mocks")',
    name: 'outputPath',
    type: String,
  },
  {
    description: 'Base URL for MSW handlers (default: "*")',
    name: 'baseUrl',
    type: String,
  },
  {
    description: 'Global delay for all handlers (true|false|<number>)',
    name: 'globalDelay',
    type: String,
  },
  {
    description: 'Clean <outputPath>/generated directory before generation',
    name: 'clean',
    type: Boolean,
  },
  {
    alias: 'f',
    description: 'Force overwrite of config files',
    name: 'force',
    type: Boolean,
  },
  {
    description: 'Command to run after generation (can be specified multiple times)',
    multiple: true,
    name: 'postHook',
    type: String,
  },
  {
    alias: 'h',
    description: 'Display this usage guide',
    name: 'help',
    type: Boolean,
  },
];

export function parseCLI(): CLIOptions {
  return commandLineArgs(optionDefinitions) as CLIOptions;
}

export function showHelp(): void {
  const sections = [
    {
      content: 'Generate MSW handlers from OpenAPI 3.0 specifications',
      header: 'MSW Generator',
    },
    {
      header: 'Options',
      optionList: optionDefinitions,
    },
    {
      content: [
        {
          desc: '1. Basic usage',
          example: '$ node tools/msw-generator/dist/index.js',
        },
        {
          desc: '2. Clean and regenerate',
          example: '$ node tools/msw-generator/dist/index.js --clean',
        },
        {
          desc: '3. Force overwrite configs',
          example: '$ node tools/msw-generator/dist/index.js --clean --force',
        },
        {
          desc: '4. With custom options',
          example:
            '$ node tools/msw-generator/dist/index.js --outputPath "src/test/mocks" --baseUrl "http://localhost:3000" --globalDelay false',
        },
      ],
      header: 'Examples',
    },
  ];

  console.log(commandLineUsage(sections));
}

export function cliToConfig(options: CLIOptions): Partial<GeneratorConfig> {
  const config: Partial<GeneratorConfig> = {};

  if (options.openApiPath) config.openApiPath = options.openApiPath;
  if (options.tsTypesPath) config.tsTypesPath = options.tsTypesPath;
  if (options.outputPath) config.outputPath = options.outputPath;
  if (options.baseUrl) config.baseUrl = options.baseUrl;
  if (options.clean !== undefined) config.clean = options.clean;
  if (options.force !== undefined) config.force = options.force;
  if (options.postHook) config.postHooks = options.postHook;

  // Parse globalDelay
  if (options.globalDelay !== undefined) {
    if (options.globalDelay === 'true') {
      config.globalDelay = true;
    } else if (options.globalDelay === 'false') {
      config.globalDelay = false;
    } else {
      const num = parseInt(options.globalDelay, 10);
      if (!isNaN(num)) {
        config.globalDelay = num;
      }
    }
  }

  return config;
}
