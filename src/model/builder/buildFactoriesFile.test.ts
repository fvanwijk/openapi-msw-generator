import { describe, expect, it } from 'vitest';

import { buildFactoriesFile } from './buildFactoriesFile';
import type { ResolvedConfig } from '../../config/types';
import type { SchemaAnalysis } from '../../parser/schema-analyzer';
import type { SchemaModel } from '../types';

describe('buildFactoriesFile', () => {
  it('should build factories file model if used schemas exist', () => {
    const schemas = new Map<string, SchemaModel>([
      [
        'Post',
        {
          dependencies: [],
          name: 'Post',
          tsType: 'Post',
          type: 'object',
        },
      ],
    ]);
    const analysis = {
      dependencies: new Map(),
      usedSchemas: new Set(['Post']),
    } as unknown as SchemaAnalysis;
    const config = {
      tsTypesPath: './types.ts',
    } as ResolvedConfig;

    const file = buildFactoriesFile(schemas, analysis, config);
    expect(file).toMatchSnapshot();
    expect(file).toHaveProperty('filePath');
    expect(file).toHaveProperty('imports');
    expect(file?.imports[0].isType).toBe(true);
  });

  it('should return undefined if no used schemas', () => {
    const schemas = new Map<string, SchemaModel>();
    const analysis = {
      dependencies: new Map(),
      usedSchemas: new Set(),
    } as unknown as SchemaAnalysis;
    const config = {
      tsTypesPath: './types.ts',
    } as ResolvedConfig;

    const file = buildFactoriesFile(schemas, analysis, config);
    expect(file).toBeUndefined();
  });

  it('uses outputPath for factories file location', () => {
    const schemas = new Map<string, SchemaModel>([
      [
        'Post',
        {
          dependencies: [],
          name: 'Post',
          tsType: 'Post',
          type: 'object',
        },
      ],
    ]);
    const analysis = {
      dependencies: new Map(),
      usedSchemas: new Set(['Post']),
    } as unknown as SchemaAnalysis;

    const file = buildFactoriesFile(schemas, analysis, {
      outputPath: 'test/mocks',
      tsTypesPath: './types.ts',
    } as ResolvedConfig);

    expect(file?.filePath).toBe('test/mocks/config/factories.ts');
  });
});
