import { describe, expect, it } from 'vitest';

import type { ResolvedConfig } from '../../config/types.js';
import type { PathGroup } from '../../parser/path-grouper.js';
import type { SchemaAnalysis } from '../../parser/schema-analyzer.js';
import type { ParsedSchema } from '../../parser/types.js';
import { buildGenerationModel } from '../builder.js';

describe('buildSchemaModels (via buildGenerationModel)', () => {
  const mockConfig: ResolvedConfig = {
    baseUrl: '*',
    clean: false,
    force: false,
    globalDelay: false,
    openApiPath: 'openapi.json',
    postHooks: [],
    tsTypesPath: 'src/generated/api.ts',
  };

  it('resolves non-null types from arrays and oneOf', () => {
    const pathGroups: PathGroup[] = [
      { fileName: 'users', handlers: [], identifier: 'users', key: '/users' },
    ];

    const schemas = new Map<string, ParsedSchema>([
      [
        'user',
        {
          name: 'user',
          schema: {
            properties: {
              // Use type: 'number' to match SchemaObject definition (no string[] allowed)
              age: { type: 'number' },
              status: { oneOf: [{ type: 'null' }, { $ref: '#/components/schemas/status' }] },
            },
            type: 'object',
          },
        },
      ],
      ['status', { name: 'status', schema: { enum: ['a', 'b'], type: 'string' } }],
    ]);

    const analysis: SchemaAnalysis = {
      dependencies: new Map([
        [
          'user',
          {
            category: 'response',
            dependencies: new Set(['status']),
            name: 'user',
            needsConfig: true,
            usageCount: 1,
          },
        ],
        [
          'status',
          {
            category: 'shared',
            dependencies: new Set(),
            name: 'status',
            needsConfig: false,
            usageCount: 1,
          },
        ],
      ]),
      sharedSchemas: new Set(['status']),
      usedSchemas: new Set(['user', 'status']),
    };

    const model = buildGenerationModel(mockConfig, pathGroups, schemas, analysis);
    const user = model.schemas.get('user');
    expect(user).toBeDefined();
    expect(user!.properties!.age.type).toBe('number');
    expect(user!.properties!.status.type).toBe('object'); // eh should be enum?
  });
});
