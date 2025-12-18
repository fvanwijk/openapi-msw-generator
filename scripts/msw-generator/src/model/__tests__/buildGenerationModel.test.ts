import { describe, expect, it } from 'vitest';

import type { ResolvedConfig } from '../../config/types.js';
import type { PathGroup } from '../../parser/path-grouper.js';
import type { SchemaAnalysis } from '../../parser/schema-analyzer.js';
import type { ParsedSchema } from '../../parser/types.js';
import { buildGenerationModel } from '../builder.js';

describe('buildGenerationModel', () => {
  const mockConfig: ResolvedConfig = {
    baseUrl: '*',
    clean: false,
    force: false,
    globalDelay: false,
    openApiPath: 'openapi.json',
    postHooks: [],
    tsTypesPath: 'src/generated/api.ts',
  };

  it('returns a valid generation model for a simple path group', () => {
    const pathGroups: PathGroup[] = [
      { fileName: 'posts', handlers: [], identifier: 'posts', key: '/posts' },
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
            usageCount: 1,
          },
        ],
      ]),
      sharedSchemas: new Set(),
      usedSchemas: new Set(['post']),
    };

    const model = buildGenerationModel(mockConfig, pathGroups, schemas, analysis);

    expect(model.config).toBe(mockConfig);
    expect(model.files).toBeDefined();
    expect(Array.isArray(model.files.handlers)).toBe(true);
  });
});
