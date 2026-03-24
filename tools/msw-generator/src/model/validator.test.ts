import { describe, expect, it } from 'vitest';

import type { GenerationModel } from './types';
import { validateModel } from './validator';

describe('model/validator', () => {
  describe('validateModel', () => {
    it('validates a complete model successfully', () => {
      const model: GenerationModel = {
        config: {
          baseUrl: '*',
          clean: false,
          force: false,
          globalDelay: true,
          ignoreEndpoints: [],
          openApiPath: './openapi.json',
          postHooks: [],
          tsTypesPath: './types.ts',
        },
        files: {
          configs: [
            {
              fileName: 'post.ts',
              filePath: 'src/mocks/config/post.ts',
              imports: [],
              schema: {
                dependencies: [],
                name: 'Post',
                tsType: 'Post',
                type: 'object',
              },
            },
          ],
          handlers: [
            {
              fileName: 'posts.ts',
              filePath: 'src/mocks/generated/posts.ts',
              handlers: [],
              imports: [],
              pathGroup: {
                fileName: 'posts.ts',
                handlers: [],
                identifier: 'posts',
                key: '/posts',
                needsMapToCollectionItem: false,
                needsMapToQueryCondition: false,
                pathParams: [],
              },
            },
          ],
          main: {
            delayValue: true,
            fileName: 'handlers.ts',
            filePath: 'src/mocks/generated/handlers.ts',
            handlerFiles: ['posts'],
            hasDelay: true,
            imports: [],
          },
          schemas: {
            fileName: 'schemas.ts',
            filePath: 'src/mocks/generated/schemas.ts',
            imports: [],
            schemas: ['Post'],
          },
        },
        pathGroups: [
          {
            fileName: 'posts.ts',
            handlers: [
              {
                isArray: true,
                method: 'get',
                mswPath: '/posts',
                name: 'getPostsHandler',
                path: '/posts',
                pathParams: [],
                responseSchema: 'Post',
                statusCode: '200',
                useCollection: true,
              },
            ],
            identifier: 'posts',
            key: '/posts',
            needsMapToCollectionItem: false,
            needsMapToQueryCondition: false,
            pathParams: [],
          },
        ],
        schemas: new Map([
          [
            'Post',
            {
              dependencies: [],
              name: 'Post',
              tsType: 'Post',
              type: 'object',
            },
          ],
        ]),
      };

      const result = validateModel(model);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('detects missing config values', () => {
      const model: GenerationModel = {
        config: {
          baseUrl: '*',
          clean: false,
          force: false,
          globalDelay: true,
          ignoreEndpoints: [],
          openApiPath: '',
          postHooks: [],
          tsTypesPath: '',
        },
        files: {
          configs: [],
          handlers: [],
          main: {
            delayValue: false,
            fileName: 'handlers.ts',
            filePath: '',
            handlerFiles: [],
            hasDelay: false,
            imports: [],
          },
          schemas: { fileName: 'schemas.ts', filePath: '', imports: [], schemas: [] },
        },
        pathGroups: [],
        schemas: new Map(),
      };

      const result = validateModel(model);

      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Config missing openApiPath');
      expect(result.errors).toContain('Config missing tsTypesPath');
    });

    it('detects handlers without names or methods', () => {
      const model: GenerationModel = {
        config: {
          baseUrl: '*',
          clean: false,
          force: false,
          globalDelay: true,
          ignoreEndpoints: [],
          openApiPath: './openapi.json',
          postHooks: [],
          tsTypesPath: './types.ts',
        },
        files: {
          configs: [],
          handlers: [],
          main: {
            delayValue: false,
            fileName: 'handlers.ts',
            filePath: '',
            handlerFiles: [],
            hasDelay: false,
            imports: [],
          },
          schemas: { fileName: 'schemas.ts', filePath: '', imports: [], schemas: [] },
        },
        pathGroups: [
          {
            fileName: 'posts.ts',
            handlers: [
              {
                isArray: false,
                method: 'get',
                mswPath: '/posts',
                name: '',
                path: '/posts',
                pathParams: [],
                statusCode: '200',
                useCollection: false,
              },
            ],
            identifier: 'posts',
            key: '/posts',
            needsMapToCollectionItem: false,
            needsMapToQueryCondition: false,
            pathParams: [],
          },
        ],
        schemas: new Map(),
      };

      const result = validateModel(model);

      expect(result.valid).toBe(false);
      expect(result.errors.some((e) => e.includes('missing name'))).toBe(true);
    });

    it('warns about path groups with no handlers', () => {
      const model: GenerationModel = {
        config: {
          baseUrl: '*',
          clean: false,
          force: false,
          globalDelay: true,
          ignoreEndpoints: [],
          openApiPath: './openapi.json',
          postHooks: [],
          tsTypesPath: './types.ts',
        },
        files: {
          configs: [],
          handlers: [],
          main: {
            delayValue: false,
            fileName: 'handlers.ts',
            filePath: '',
            handlerFiles: [],
            hasDelay: false,
            imports: [],
          },
          schemas: { fileName: 'schemas.ts', filePath: '', imports: [], schemas: [] },
        },
        pathGroups: [
          {
            fileName: 'posts.ts',
            handlers: [],
            identifier: 'posts',
            key: '/posts',
            needsMapToCollectionItem: false,
            needsMapToQueryCondition: false,
            pathParams: [],
          },
        ],
        schemas: new Map(),
      };

      const result = validateModel(model);

      expect(result.warnings.some((w) => w.includes('no handlers'))).toBe(true);
    });
  });
});
