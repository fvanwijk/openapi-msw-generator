import { describe, expect, it } from 'vitest';

import { resolveConfig } from './types';

describe('config/types', () => {
  describe('resolveConfig', () => {
    it('throws error if openApiPath is missing', () => {
      expect(() => resolveConfig({ tsTypesPath: './types.ts' })).toThrow(
        'openApiPath is required in config',
      );
    });

    it('throws error if tsTypesPath is missing', () => {
      expect(() => resolveConfig({ openApiPath: './openapi.json' })).toThrow(
        'tsTypesPath is required in config',
      );
    });

    it('resolves config with defaults', () => {
      const config = resolveConfig({
        openApiPath: './openapi.json',
        tsTypesPath: './types.ts',
      });

      expect(config).toEqual({
        baseUrl: '*',
        clean: false,
        force: false,
        globalDelay: true,
        ignoreEndpoints: [],
        openApiPath: './openapi.json',
        outputPath: 'src/mocks',
        postHooks: [],
        tsTypesPath: './types.ts',
      });
    });

    it('overrides defaults with provided values', () => {
      const config = resolveConfig({
        baseUrl: 'http://localhost:3000',
        clean: true,
        force: true,
        globalDelay: 500,
        ignoreEndpoints: [{ method: 'get', path: '/internal/**' }, { tag: 'private-*' }],
        openApiPath: './openapi.json',
        outputPath: './test-mocks',
        postHooks: ['npm run format'],
        tsTypesPath: './types.ts',
      });

      expect(config).toEqual({
        baseUrl: 'http://localhost:3000',
        clean: true,
        force: true,
        globalDelay: 500,
        ignoreEndpoints: [{ method: 'get', path: '/internal/**' }, { tag: 'private-*' }],
        openApiPath: './openapi.json',
        outputPath: './test-mocks',
        postHooks: ['npm run format'],
        tsTypesPath: './types.ts',
      });
    });

    it('handles globalDelay as false', () => {
      const config = resolveConfig({
        globalDelay: false,
        openApiPath: './openapi.json',
        tsTypesPath: './types.ts',
      });

      expect(config.globalDelay).toBe(false);
    });

    it('normalizes outputPath by trimming trailing slashes and windows separators', () => {
      const config = resolveConfig({
        openApiPath: './openapi.json',
        outputPath: 'src\\mocks\\',
        tsTypesPath: './types.ts',
      });

      expect(config.outputPath).toBe('src/mocks');
    });
  });
});
