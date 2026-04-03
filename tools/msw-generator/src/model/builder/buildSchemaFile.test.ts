import { describe, expect, it } from 'vitest';

import type { ResolvedConfig } from '../../config/types';
import type { PathGroupModel } from '../types';
import { buildSchemaFile } from './buildSchemaFile';

describe('buildSchemaFile', () => {
  it('should build schema file model with imports', () => {
    const pathGroups: PathGroupModel[] = [
      {
        fileName: 'pets.ts',
        handlers: [],
        identifier: 'pets',
        key: 'pets',
        needsMapToCollectionItem: false,
        needsMapToQueryCondition: false,
        pathParams: [],
        primarySchema: 'Pet',
      },
    ];
    const config = {
      tsTypesPath: './types.ts',
    } as ResolvedConfig;

    const file = buildSchemaFile(pathGroups, config);
    expect(file).toHaveProperty('filePath');
    expect(file).toHaveProperty('imports');
    expect(file.imports[0].isType).toBe(true);
  });

  it('uses outputPath for schema file location', () => {
    const file = buildSchemaFile([], {
      outputPath: 'test/mocks',
      tsTypesPath: './types.ts',
    } as ResolvedConfig);

    expect(file.filePath).toBe('test/mocks/generated/schemas.ts');
  });
});
