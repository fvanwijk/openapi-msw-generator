import { describe, expect, it } from 'vitest';

import type { ResolvedConfig } from '../../config/types';
import type { PathGroupModel, SchemaModel } from '../types';
import { buildConfigFiles } from './buildConfigFiles';

describe('buildConfigFiles', () => {
  it('should build config files for path groups with primary schema', () => {
    const schemas = new Map<string, SchemaModel>([
      [
        'Pet',
        {
          dependencies: [],
          name: 'Pet',
          tsType: 'Pet',
          type: 'object',
        },
      ],
    ]);
    const config = {
      tsTypesPath: './types.ts',
    } as ResolvedConfig;
    const pathGroupModels: PathGroupModel[] = [
      {
        fileName: 'pets.ts',
        handlers: [
          {
            isArray: false,
            method: 'post',
            mswPath: '/pets',
            name: 'postPets',
            operationId: 'createPet',
            path: '/pets',
            pathParams: [],
            requestSchema: 'Pet',
            responseSchema: undefined,
            statusCode: '201',
            useCollection: true,
          },
        ],
        identifier: 'pets',
        key: 'pets',
        needsMapToCollectionItem: true,
        needsMapToQueryCondition: true,
        pathParams: [],
        primarySchema: 'Pet',
      },
    ];

    const files = buildConfigFiles(schemas, config, pathGroupModels);
    expect(files).toMatchSnapshot();
  });
});
