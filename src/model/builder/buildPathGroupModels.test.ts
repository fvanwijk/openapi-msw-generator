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

  it('marks collection delete handlers as collection-backed when a primary schema exists', () => {
    const pathGroups: PathGroup[] = [
      {
        fileName: 'posts.ts',
        handlers: [
          {
            isArray: true,
            method: 'get',
            operationId: 'listPosts',
            path: '/posts',
            pathParams: [],
            requestSchema: undefined,
            responseSchema: 'Post',
            statusCode: '200',
          },
          {
            isArray: false,
            method: 'delete',
            operationId: 'deletePosts',
            path: '/posts',
            pathParams: [],
            requestSchema: undefined,
            responseSchema: undefined,
            statusCode: '204',
          },
        ],
        identifier: 'posts',
        key: 'posts',
      },
    ];
    const schemas = new Map<string, SchemaModel>();
    const config = {
      baseUrl: '/',
    } as ResolvedConfig;

    const models = buildPathGroupModels(pathGroups, schemas, config);

    expect(models[0].handlers[1]).toMatchObject({
      name: 'deletePostsHandler',
      useCollection: true,
    });
  });

  it('infers the primary schema for nested delete-only resources', () => {
    const pathGroups: PathGroup[] = [
      {
        fileName: 'postComments.ts',
        handlers: [
          {
            isArray: false,
            method: 'delete',
            operationId: 'DeletePostComments',
            path: '/posts/{id}/comments',
            pathParams: [{ name: 'id', type: 'string' }],
            requestSchema: undefined,
            responseSchema: undefined,
            statusCode: '204',
          },
        ],
        identifier: 'postComments',
        key: '/posts/:id/comments',
      },
    ];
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
      baseUrl: '/',
    } as ResolvedConfig;

    const models = buildPathGroupModels(pathGroups, schemas, config);

    expect(models[0]).toMatchObject({
      needsMapToQueryCondition: true,
      primarySchema: 'comment',
    });
    expect(models[0].handlers[0]).toMatchObject({
      name: 'deletePostCommentsHandler',
      useCollection: true,
    });
  });
});
