import { describe, expect, it } from 'vitest';

import type { ResolvedConfig } from '../../config/types.js';
import type { PathGroup } from '../../parser/path-grouper.js';
import type { SchemaAnalysis } from '../../parser/schema-analyzer.js';
import type { ParsedSchema } from '../../parser/types.js';
import { buildGenerationModel } from '../builder.js';

describe('files models (via buildGenerationModel)', () => {
  const mockConfig: ResolvedConfig = {
    baseUrl: '*',
    clean: false,
    force: false,
    globalDelay: false,
    openApiPath: 'openapi.json',
    postHooks: [],
    tsTypesPath: 'src/generated/api.ts',
  };

  it('builds handler and config file models', () => {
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
    ];

    const schemas = new Map<string, ParsedSchema>([
      [
        'Post',
        { name: 'Post', schema: { properties: { id: { type: 'string' } }, type: 'object' } },
      ],
    ]);

    const analysis: SchemaAnalysis = {
      dependencies: new Map([
        [
          'Post',
          {
            category: 'response',
            dependencies: new Set(),
            name: 'Post',
            needsConfig: true,
            usageCount: 1,
          },
        ],
      ]),
      sharedSchemas: new Set(),
      usedSchemas: new Set(['Post']),
    };

    const model = buildGenerationModel(mockConfig, pathGroups, schemas, analysis);
    expect(model.files.handlers.length).toBeGreaterThan(0);
    expect(model.files.configs.length).toBeGreaterThan(0);
    expect(model.files.schemas.schemas).toContain('Post');
  });
});
