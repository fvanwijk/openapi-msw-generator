import { describe, expect, it } from 'vitest';

import type { ResolvedConfig } from '../../config/types';
import type { PathGroupModel, SchemaModel } from '../types';
import { buildHandlerFiles } from './buildHandlerFiles';

describe('buildHandlerFiles', () => {
  it('should build handler files with imports', () => {
    const pathGroups: PathGroupModel[] = [
      {
        fileName: 'pets.ts',
        handlers: [
          {
            isArray: true,
            method: 'get',
            mswPath: '/pets',
            name: 'getPets',
            operationId: 'listPets',
            path: '/pets',
            pathParams: [],
            requestSchema: undefined,
            responseSchema: 'Pet',
            statusCode: '200',
            useCollection: true,
          },
        ],
        identifier: 'pets',
        key: 'pets',
        needsMapToCollectionItem: false,
        needsMapToQueryCondition: false,
        pathParams: [],
        primarySchema: 'Pet',
      },
    ];
    const schemas = new Map<string, SchemaModel>([
      [
        'Pet',
        {
          name: 'Pet',
          tsType: 'Pet',
          type: 'object',
        } as SchemaModel,
      ],
    ]);
    const config = {
      tsTypesPath: './types.ts',
    } as ResolvedConfig;

    const files = buildHandlerFiles(pathGroups, schemas, config);
    expect(files[0]).toHaveProperty('filePath');
    expect(files[0]).toHaveProperty('imports');
    expect(files[0].imports.some((imp) => imp.from === 'msw/http')).toBe(true);
  });

  it('uses outputPath for generated handler file locations', () => {
    const pathGroups: PathGroupModel[] = [
      {
        fileName: 'pets.ts',
        handlers: [],
        identifier: 'pets',
        key: 'pets',
        needsMapToCollectionItem: false,
        needsMapToQueryCondition: false,
        pathParams: [],
        primarySchema: undefined,
      },
    ];

    const files = buildHandlerFiles(pathGroups, new Map(), {
      outputPath: 'test/mocks',
      tsTypesPath: './types.ts',
    } as ResolvedConfig);

    expect(files[0]?.filePath).toBe('test/mocks/generated/pets.ts');
  });
});
