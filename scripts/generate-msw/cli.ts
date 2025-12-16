import commandLineArgs from 'command-line-args';
import commandLineUsage from 'command-line-usage';

const optionDefinitions = [
  {
    alias: 'h',
    description: 'Display this usage guide',
    name: 'help',
    type: Boolean,
  },
  {
    description: 'Path to the OpenAPI specification file',
    name: 'openApiPath',
    type: String,
  },
  {
    description: 'Path to the generated TypeScript types',
    name: 'tsTypesPath',
    type: String,
  },
  {
    description: 'Base URL prefix for handler paths. Default: * (matches any origin)',
    name: 'baseUrl',
    type: String,
  },
  {
    description: 'Global delay for all handlers (true, false, or number in ms). Default: true',
    name: 'globalDelay',
    type: String,
  },
  {
    description: 'Clean generated/ directory before regenerating (removes stale handlers)',
    name: 'clean',
    type: Boolean,
  },
  {
    alias: 'f',
    description: 'Force overwrite of config files (use with --clean to also remove config/)',
    name: 'force',
    type: Boolean,
  },
  {
    description: 'Command to run after generation (can be specified multiple times)',
    multiple: true,
    name: 'postHook',
    type: String,
  },
];

const sections = [
  {
    content: 'Generates MSW request handlers and mock data from an OpenAPI specification.',
    header: 'MSW Handler Generator',
  },
  {
    header: 'Options',
    optionList: optionDefinitions,
  },
  {
    content: [
      {
        desc: '1. Generate with config file',
        example: '$ npm run generate:msw',
      },
      {
        desc: '2. Override config with CLI arguments',
        example: '$ npm run generate:msw -- --openApiPath=./api.json --force',
      },
      {
        desc: '3. Clean and regenerate everything',
        example: '$ npm run generate:msw -- --clean --force',
      },
      {
        desc: '4. Add custom post hooks',
        example: '$ npm run generate:msw -- --postHook="prettier --write src/mocks/**"',
      },
    ],
    header: 'Examples',
  },
];

export function parseCliArgs() {
  return commandLineArgs(optionDefinitions);
}

export function showHelp() {
  const usage = commandLineUsage(sections);
  console.log(usage);
}
