import { describe, expect, it } from 'vitest';

import { buildSchemaModels } from './buildSchemaModels';
import type { SchemaAnalysis } from '../../parser/schema-analyzer';
import type { ParsedSchema } from '../../parser/types';

describe('buildSchemaModels', () => {
  it('should build schema models for used schemas', () => {
    const schemas = new Map<string, ParsedSchema>([
      [
        'Pet',
        {
          name: 'Pet',
          schema: { properties: { name: { type: 'string' } }, type: 'object' },
        },
      ],
    ]);
    const analysis = {
      dependencies: new Map([['Pet', { dependencies: new Set() }]]),
      usedSchemas: new Set(['Pet']),
    } as unknown as SchemaAnalysis;

    const models = buildSchemaModels(schemas, analysis);
    expect(models.has('Pet')).toBe(true);
    expect(models.get('Pet')).toMatchObject({
      name: 'Pet',
      properties: {
        name: expect.any(Object),
      },
      tsType: 'Pet',
      type: 'object',
    });
  });

  it('treats a nullable object schema as a nullable object', () => {
    const schemas = new Map<string, ParsedSchema>([
      ['Pet', { name: 'Pet', schema: { type: ['object', 'null'] } }],
    ]);
    const analysis = {
      dependencies: new Map([['Pet', { dependencies: new Set() }]]),
      usedSchemas: new Set(['Pet']),
    } as unknown as SchemaAnalysis;

    expect(buildSchemaModels(schemas, analysis).get('Pet')).toMatchObject({
      nullable: true,
      type: 'object',
    });
  });

  it('should skip unused schemas', () => {
    const schemas = new Map<string, ParsedSchema>([
      ['Pet', { name: 'Pet', schema: { type: 'object' } }],
    ]);
    const analysis = {
      dependencies: new Map(),
      usedSchemas: new Set(),
    } as unknown as SchemaAnalysis;

    const models = buildSchemaModels(schemas, analysis);
    expect(models.size).toBe(0);
  });
});
