import { describe, expect, it } from 'vitest';

import { buildGenerationModel } from './builder';
import type { ResolvedConfig } from '../config/types.js';
import type { PathGroup } from '../parser/path-grouper.js';
import type { SchemaAnalysis } from '../parser/schema-analyzer.js';
import type { ParsedSchema } from '../parser/types.js';

describe('model/builder', () => {
  const mockConfig: ResolvedConfig = {
    baseUrl: '*',
    clean: false,
    force: false,
    globalDelay: false,
    openApiPath: 'openapi.json',
    postHooks: [],
    tsTypesPath: 'src/generated/api.ts',
  };

  describe('buildGenerationModel', () => {
    it('builds complete model with single path group', () => {
      const pathGroups: PathGroup[] = [
        {
          fileName: 'posts',
          handlers: [
            {
              isArray: true,
              method: 'get',
              path: '/posts',
              pathParams: [],
              responseSchema: 'Post',
              statusCode: '200',
            },
            {
              isArray: false,
              method: 'post',
              path: '/posts',
              pathParams: [],
              requestSchema: 'Post',
              responseSchema: 'Post',
              statusCode: '200',
            },
            {
              isArray: false,
              method: 'get',
              path: '/posts/{id}',
              pathParams: [{ name: 'id', type: 'string' }],
              responseSchema: 'Post',
              statusCode: '200',
            },
          ],
          identifier: 'posts',
          key: '/posts',
        },
      ];

      const schemas = new Map<string, ParsedSchema>([
        [
          'Post',
          {
            name: 'Post',
            schema: {
              properties: {
                body: { type: 'string' },
                id: { type: 'string' },
                title: { type: 'string' },
              },
              required: ['title'],
              type: 'object',
            },
          },
        ],
      ]);

      const analysis: SchemaAnalysis = {
        dependencies: new Map([
          [
            'Post',
            {
              category: 'request',
              dependencies: new Set(),
              name: 'Post',
              needsConfig: true,
              usageCount: 3,
            },
          ],
        ]),
        sharedSchemas: new Set(),
        usedSchemas: new Set(['Post']),
      };

      const model = buildGenerationModel(mockConfig, pathGroups, schemas, analysis);

      expect(model.config).toBe(mockConfig);
      expect(model.schemas.size).toBe(1);
      expect(model.schemas.has('Post')).toBe(true);
      expect(model.pathGroups).toHaveLength(1);
      expect(model.pathGroups[0].identifier).toBe('posts');
      expect(model.pathGroups[0].handlers).toHaveLength(3);
      expect(model.files.handlers).toHaveLength(1);
      expect(model.files.configs).toHaveLength(1);
      expect(model.files.schemas).toBeDefined();
      expect(model.files.main).toBeDefined();
    });

    it('builds model with nested path groups', () => {
      const pathGroups: PathGroup[] = [
        {
          fileName: 'posts',
          handlers: [
            {
              isArray: true,
              method: 'get',
              path: '/posts',
              pathParams: [],
              responseSchema: 'Post',
              statusCode: '200',
            },
          ],
          identifier: 'posts',
          key: '/posts',
        },
        {
          fileName: 'postsComments',
          handlers: [
            {
              isArray: true,
              method: 'get',
              path: '/posts/{postId}/comments',
              pathParams: [{ name: 'postId', type: 'string' }],
              responseSchema: 'Comment',
              statusCode: '200',
            },
          ],
          identifier: 'postsComments',
          key: '/posts/{postId}/comments',
        },
      ];

      const schemas = new Map<string, ParsedSchema>([
        [
          'Post',
          {
            name: 'Post',
            schema: {
              properties: { id: { type: 'string' }, title: { type: 'string' } },
              type: 'object',
            },
          },
        ],
        [
          'Comment',
          {
            name: 'Comment',
            schema: {
              properties: {
                body: { type: 'string' },
                id: { type: 'string' },
                postId: { type: 'string' },
              },
              type: 'object',
            },
          },
        ],
      ]);

      const analysis: SchemaAnalysis = {
        dependencies: new Map([
          [
            'Post',
            {
              category: 'request',
              dependencies: new Set([]),
              name: 'Post',
              needsConfig: true,
              usageCount: 1,
            },
          ],
          [
            'Comment',
            {
              category: 'request',
              dependencies: new Set([]),
              name: 'Comment',
              needsConfig: true,
              usageCount: 1,
            },
          ],
        ]),
        sharedSchemas: new Set(),
        usedSchemas: new Set(['Post', 'Comment']),
      };

      const model = buildGenerationModel(mockConfig, pathGroups, schemas, analysis);

      expect(model.pathGroups).toHaveLength(2);
      expect(model.pathGroups[0].identifier).toBe('posts');
      expect(model.pathGroups[1].identifier).toBe('postsComments');
      expect(model.files.handlers).toHaveLength(2);
      expect(model.files.configs).toHaveLength(2);
    });

    it('builds handler models with correct properties', () => {
      const pathGroups: PathGroup[] = [
        {
          fileName: 'posts',
          handlers: [
            {
              isArray: false,
              method: 'get',
              path: '/posts/{id}',
              pathParams: [{ name: 'id', type: 'string' }],
              responseSchema: 'post',
              statusCode: '200',
            },
            {
              isArray: false,
              method: 'delete',
              path: '/posts/{id}',
              pathParams: [{ name: 'id', type: 'string' }],
              statusCode: '204',
            },
          ],
          identifier: 'posts',
          key: '/posts',
        },
      ];

      const schemas = new Map<string, ParsedSchema>([
        [
          'post',
          {
            name: 'post',
            schema: { properties: { id: { type: 'string' } }, type: 'object' },
          },
        ],
      ]);

      const analysis: SchemaAnalysis = {
        dependencies: new Map([
          [
            'post',
            {
              category: 'response',
              dependencies: new Set([]),
              name: 'post',
              needsConfig: true,
              usageCount: 1,
            },
          ],
        ]),
        sharedSchemas: new Set(),
        usedSchemas: new Set(['post']),
      };

      const model = buildGenerationModel(mockConfig, pathGroups, schemas, analysis);

      const handlers = model.pathGroups[0].handlers;
      expect(handlers).toHaveLength(2);

      const getHandler = handlers.find((h) => h.method === 'get');
      expect(getHandler).toBeDefined();
      expect(getHandler?.name).toBe('getPostHandler'); // Singular form
      expect(getHandler?.mswPath).toBe('*/posts/:id');
      expect(getHandler?.pathParams).toHaveLength(1);
      expect(getHandler?.responseSchema).toBe('Post'); // PascalCase
      expect(getHandler?.useCollection).toBe(true);

      const deleteHandler = handlers.find((h) => h.method === 'delete');
      expect(deleteHandler).toBeDefined();
      expect(deleteHandler?.name).toBe('deletePostHandler');
      expect(deleteHandler?.useCollection).toBe(true);
    });

    it('determines primary schema from POST request', () => {
      const pathGroups: PathGroup[] = [
        {
          fileName: 'posts',
          handlers: [
            {
              isArray: false,
              method: 'post',
              path: '/posts',
              pathParams: [],
              requestSchema: 'post',
              responseSchema: 'post',
              statusCode: '200',
            },
          ],
          identifier: 'posts',
          key: '/posts',
        },
      ];

      const schemas = new Map<string, ParsedSchema>([
        [
          'post',
          {
            name: 'post',
            schema: { properties: { title: { type: 'string' } }, type: 'object' },
          },
        ],
      ]);

      const analysis: SchemaAnalysis = {
        dependencies: new Map([
          [
            'post',
            {
              category: 'request',
              dependencies: new Set([]),
              name: 'post',
              needsConfig: true,
              usageCount: 1,
            },
          ],
        ]),
        sharedSchemas: new Set(),
        usedSchemas: new Set(['post']),
      };

      const model = buildGenerationModel(mockConfig, pathGroups, schemas, analysis);

      expect(model.pathGroups[0].primarySchema).toBe('Post');
      expect(model.files.handlers[0].collectionSchema).toBe('Post');
    });

    it('builds config files with inline dependencies', () => {
      const pathGroups: PathGroup[] = [
        {
          fileName: 'posts',
          handlers: [
            {
              isArray: false,
              method: 'post',
              path: '/posts',
              pathParams: [],
              requestSchema: 'Post',
              responseSchema: 'Post',
              statusCode: '200',
            },
          ],
          identifier: 'posts',
          key: '/posts',
        },
      ];

      const schemas = new Map<string, ParsedSchema>([
        [
          'Post',
          {
            name: 'Post',
            schema: {
              properties: {
                id: { type: 'string' },
                tag: { $ref: '#/components/schemas/Tag' },
              },
              type: 'object',
            },
          },
        ],
        [
          'Tag',
          {
            name: 'Tag',
            schema: { enum: ['draft', 'published'], type: 'string' },
          },
        ],
      ]);

      const analysis: SchemaAnalysis = {
        dependencies: new Map([
          [
            'Post',
            {
              category: 'request',
              dependencies: new Set(['Tag']),
              name: 'Post',
              needsConfig: true,
              usageCount: 1,
            },
          ],
          [
            'Tag',
            {
              category: 'shared',
              dependencies: new Set([]),
              name: 'Tag',
              needsConfig: false,
              usageCount: 1,
            },
          ],
        ]),
        sharedSchemas: new Set(),
        usedSchemas: new Set(['Post', 'Tag']),
      };

      const model = buildGenerationModel(mockConfig, pathGroups, schemas, analysis);

      const configFile = model.files.configs[0];
      expect(configFile.schema.name).toBe('Post');
      expect(configFile.fileName).toBe('posts.ts');
      expect(configFile.inlineDependencies).toHaveLength(1);
      expect(configFile.inlineDependencies[0].name).toBe('Tag');
    });

    it('builds schema file with correct imports', () => {
      const pathGroups: PathGroup[] = [
        {
          fileName: 'posts',
          handlers: [
            {
              isArray: true,
              method: 'get',
              path: '/posts',
              pathParams: [],
              responseSchema: 'post',
              statusCode: '200',
            },
          ],
          identifier: 'posts',
          key: '/posts',
        },
      ];

      const schemas = new Map<string, ParsedSchema>([
        [
          'post',
          {
            name: 'post',
            schema: { properties: { id: { type: 'string' } }, type: 'object' },
          },
        ],
      ]);

      const analysis: SchemaAnalysis = {
        dependencies: new Map([
          [
            'post',
            {
              category: 'response',
              dependencies: new Set([]),
              name: 'post',
              needsConfig: true,
              usageCount: 1,
            },
          ],
        ]),
        sharedSchemas: new Set(),
        usedSchemas: new Set(['post']),
      };

      const model = buildGenerationModel(mockConfig, pathGroups, schemas, analysis);

      const schemaFile = model.files.schemas;
      expect(schemaFile.schemas).toContain('Post');
      expect(schemaFile.imports).toHaveLength(1);
      expect(schemaFile.imports[0].isType).toBe(true);
      expect(schemaFile.imports[0].named).toContain('Post'); // PascalCase in imports
    });

    it('sets needsMapToQuery correctly', () => {
      const pathGroups: PathGroup[] = [
        {
          fileName: 'posts',
          handlers: [
            {
              isArray: true,
              method: 'get',
              path: '/posts',
              pathParams: [],
              responseSchema: 'post',
              statusCode: '200',
            },
            {
              isArray: false,
              method: 'get',
              path: '/posts/{id}',
              pathParams: [{ name: 'id', type: 'string' }],
              responseSchema: 'post',
              statusCode: '200',
            },
          ],
          identifier: 'posts',
          key: '/posts',
        },
      ];

      const schemas = new Map<string, ParsedSchema>([
        [
          'post',
          {
            name: 'post',
            schema: { properties: { id: { type: 'string' } }, type: 'object' },
          },
        ],
      ]);

      const analysis: SchemaAnalysis = {
        dependencies: new Map([
          [
            'post',
            {
              category: 'response',
              dependencies: new Set([]),
              name: 'post',
              needsConfig: true,
              usageCount: 2,
            },
          ],
        ]),
        sharedSchemas: new Set(),
        usedSchemas: new Set(['post']),
      };

      const model = buildGenerationModel(mockConfig, pathGroups, schemas, analysis);

      expect(model.pathGroups[0].needsMapToQuery).toBe(true);
    });

    it('applies baseUrl to handler paths', () => {
      const configWithBaseUrl: ResolvedConfig = {
        ...mockConfig,
        baseUrl: 'https://api.example.com',
      };

      const pathGroups: PathGroup[] = [
        {
          fileName: 'posts',
          handlers: [
            {
              isArray: true,
              method: 'get',
              path: '/posts',
              pathParams: [],
              responseSchema: 'post',
              statusCode: '200',
            },
          ],
          identifier: 'posts',
          key: '/posts',
        },
      ];

      const schemas = new Map<string, ParsedSchema>([
        [
          'post',
          {
            name: 'post',
            schema: { properties: { id: { type: 'string' } }, type: 'object' },
          },
        ],
      ]);

      const analysis: SchemaAnalysis = {
        dependencies: new Map([
          [
            'post',
            {
              category: 'response',
              dependencies: new Set([]),
              name: 'post',
              needsConfig: true,
              usageCount: 1,
            },
          ],
        ]),
        sharedSchemas: new Set(),
        usedSchemas: new Set(['post']),
      };

      const model = buildGenerationModel(configWithBaseUrl, pathGroups, schemas, analysis);

      expect(model.pathGroups[0].handlers[0].mswPath).toBe('https://api.example.com/posts');
    });

    it('resolves non-null types from type arrays', () => {
      const pathGroups: PathGroup[] = [
        {
          fileName: 'users',
          handlers: [
            {
              isArray: false,
              method: 'get',
              path: '/users/{id}',
              pathParams: [{ name: 'id', type: 'string' }],
              responseSchema: 'user',
              statusCode: '200',
            },
          ],
          identifier: 'users',
          key: '/users',
        },
      ];

      const schemas = new Map<string, ParsedSchema>([
        [
          'user',
          {
            name: 'user',
            schema: {
              properties: {
                age: { type: ['null', 'number'] },
                email: { type: 'string' },
                id: { type: 'string' },
                isActive: { type: ['null', 'boolean'] },
                name: { type: ['null', 'string'] },
              },
              required: ['id', 'email'],
              type: 'object',
            },
          },
        ],
      ]);

      const analysis: SchemaAnalysis = {
        dependencies: new Map([
          [
            'user',
            {
              category: 'response',
              dependencies: new Set([]),
              name: 'user',
              needsConfig: true,
              usageCount: 1,
            },
          ],
        ]),
        sharedSchemas: new Set(),
        usedSchemas: new Set(['user']),
      };

      const model = buildGenerationModel(mockConfig, pathGroups, schemas, analysis);
      const userSchema = model.schemas.get('user');

      expect(userSchema).toBeDefined();
      expect(userSchema!.properties!.age.type).toBe('number');
      expect(userSchema!.properties!.isActive.type).toBe('boolean');
      expect(userSchema!.properties!.name.type).toBe('string');
    });

    it('resolves non-null types from oneOf unions', () => {
      const pathGroups: PathGroup[] = [
        {
          fileName: 'products',
          handlers: [
            {
              isArray: false,
              method: 'get',
              path: '/products/{id}',
              pathParams: [{ name: 'id', type: 'string' }],
              responseSchema: 'product',
              statusCode: '200',
            },
          ],
          identifier: 'products',
          key: '/products',
        },
      ];

      const schemas = new Map<string, ParsedSchema>([
        [
          'product',
          {
            name: 'product',
            schema: {
              properties: {
                id: { type: 'string' },
                name: { type: 'string' },
                price: {
                  oneOf: [{ type: 'null' }, { type: 'number' }],
                },
                status: {
                  oneOf: [{ type: 'null' }, { $ref: '#/components/schemas/status' }],
                },
              },
              required: ['id', 'name'],
              type: 'object',
            },
          },
        ],
        [
          'status',
          {
            name: 'status',
            schema: {
              enum: ['active', 'inactive', 'pending'],
              type: 'string',
            },
          },
        ],
      ]);

      const analysis: SchemaAnalysis = {
        dependencies: new Map([
          [
            'product',
            {
              category: 'response',
              dependencies: new Set(['status']),
              name: 'product',
              needsConfig: true,
              usageCount: 1,
            },
          ],
          [
            'status',
            {
              category: 'shared',
              dependencies: new Set([]),
              name: 'status',
              needsConfig: true,
              usageCount: 1,
            },
          ],
        ]),
        sharedSchemas: new Set(),
        usedSchemas: new Set(['product', 'status']),
      };

      const model = buildGenerationModel(mockConfig, pathGroups, schemas, analysis);
      const productSchema = model.schemas.get('product');

      expect(productSchema).toBeDefined();
      expect(productSchema!.properties!.price.type).toBe('number');
      expect(productSchema!.properties!.status.type).toBe('enum');
      expect(productSchema!.properties!.status.ref).toBe('status');
    });
  });
});
