import { describe, expect, it } from 'vitest';

import { buildGenerationModel } from './buildGenerationModel';
import type { ResolvedConfig } from '../../config/types';
import type { PathGroup } from '../../parser/path-grouper';
import type { SchemaAnalysis } from '../../parser/schema-analyzer';
import type { ParsedSchema } from '../../parser/types';

describe('buildGenerationModel', () => {
  it('should build a generation model with minimal input', () => {
    const config = {
      baseUrl: '/',
      tsTypesPath: './types.ts',
    } as ResolvedConfig;
    const pathGroups: PathGroup[] = [
      {
        fileName: 'pets.ts',
        handlers: [],
        identifier: 'pets',
        key: 'pets',
      },
    ];
    const schemas = new Map<string, ParsedSchema>();
    const analysis = {
      dependencies: new Map(),
      usedSchemas: new Set(),
    } as unknown as SchemaAnalysis;

    const model = buildGenerationModel(config, pathGroups, schemas, analysis);
    expect(model).toHaveProperty('config');
    expect(model).toHaveProperty('files');
    expect(model).toHaveProperty('pathGroups');
    expect(model).toHaveProperty('schemas');
  });
});
