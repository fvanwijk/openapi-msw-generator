import { describe, expect, it } from 'vitest';

import type { ResolvedConfig } from '../../config/types.js';
import type { PathGroup } from '../../parser/path-grouper.js';
import type { SchemaAnalysis } from '../../parser/schema-analyzer.js';
import type { ParsedSchema } from '../../parser/types.js';
import { buildGenerationModel } from '../builder.js';

describe('buildPathGroupModels (via buildGenerationModel)', () => {
  const mockConfig: ResolvedConfig = {
    baseUrl: '*',
    clean: false,
    force: false,
    globalDelay: false,
    openApiPath: 'openapi.json',
    postHooks: [],
    tsTypesPath: 'src/generated/api.ts',
  };

  it('sets needsMapToQuery for param routes', () => {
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
        { name: 'post', schema: { properties: { id: { type: 'string' } }, type: 'object' } },
      ],
    ]);

    const analysis: SchemaAnalysis = {
      dependencies: new Map([
        [
          'post',
          {
            category: 'response',
            dependencies: new Set(),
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
    expect(model.files.handlers[0].pathGroup.identifier).toBe('posts');
  });
});
