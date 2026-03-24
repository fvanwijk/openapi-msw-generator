import { describe, expect, it } from 'vitest';

import { buildPathGroupModels } from './buildPathGroupModels';
import type { ResolvedConfig } from '../../config/types';
import type { PathGroup } from '../../parser/path-grouper';
import type { SchemaModel } from '../types';

describe('buildPathGroupModels', () => {
  it('should build path group models with handlers', () => {
    const pathGroups: PathGroup[] = [
      {
        fileName: 'pets.ts',
        handlers: [
          {
            isArray: true,
            method: 'get',
            operationId: 'listPets',
            path: '/pets',
            pathParams: [],
            requestSchema: undefined,
            responseSchema: 'Pet',
            statusCode: '200',
          },
        ],
        identifier: 'pets',
        key: 'pets',
      },
    ];
    const schemas = new Map<string, SchemaModel>();
    const config = {
      baseUrl: '/',
    } as ResolvedConfig;

    const models = buildPathGroupModels(pathGroups, schemas, config);
    expect(models[0]).toHaveProperty('handlers');
    expect(models[0]).toHaveProperty('primarySchema', 'Pet');
    expect(models[0].handlers[0]).toHaveProperty('mswPath');
  });
});
