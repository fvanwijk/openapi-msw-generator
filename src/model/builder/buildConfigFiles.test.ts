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

  it('builds separate config files for groups sharing the same schema', () => {
    const schemas = new Map<string, SchemaModel>([
      [
        'comment',
        {
          dependencies: [],
          name: 'comment',
          properties: {
            id: { name: 'id', type: 'string' },
            postId: { name: 'postId', type: 'string' },
          },
          tsType: 'Comment',
          type: 'object',
        },
      ],
    ]);
    const config = {
      tsTypesPath: './types.ts',
    } as ResolvedConfig;
    const pathGroupModels: PathGroupModel[] = [
      {
        fileName: 'comments.ts',
        handlers: [],
        identifier: 'comments',
        key: '/comments',
        needsMapToCollectionItem: false,
        needsMapToQueryCondition: true,
        pathParams: [{ name: 'id', type: 'string' }],
        primarySchema: 'comment',
      },
      {
        fileName: 'postComments.ts',
        handlers: [],
        identifier: 'postComments',
        key: '/posts/:id/comments',
        needsMapToCollectionItem: false,
        needsMapToQueryCondition: true,
        pathParams: [{ name: 'id', type: 'string' }],
        primarySchema: 'comment',
      },
    ];

    const files = buildConfigFiles(schemas, config, pathGroupModels);

    expect(files.map((file) => file.fileName)).toEqual(['comments.ts', 'postComments.ts']);
  });

  it('uses outputPath for generated config file locations', () => {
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

    const pathGroupModels: PathGroupModel[] = [
      {
        fileName: 'pets.ts',
        handlers: [],
        identifier: 'pets',
        key: '/pets',
        needsMapToCollectionItem: true,
        needsMapToQueryCondition: false,
        pathParams: [],
        primarySchema: 'Pet',
      },
    ];

    const files = buildConfigFiles(
      schemas,
      {
        outputPath: 'test/mocks',
        tsTypesPath: './types.ts',
      } as ResolvedConfig,
      pathGroupModels,
    );

    expect(files[0]?.filePath).toBe('test/mocks/config/pets.ts');
  });
});
