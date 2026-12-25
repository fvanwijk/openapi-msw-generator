import { describe, expect, it } from 'vitest';

import { generateHandler, generateHandlerFile } from './handler';
import type { HandlerFileModel, HandlerModel } from '../model/types.js';

describe('templates/handler', () => {
  describe('generateHandler', () => {
    it('generates GET handler without params', () => {
      const handler: HandlerModel = {
        isArray: true,
        method: 'get',
        mswPath: '*/posts',
        name: 'getPostsHandler',
        path: '/posts',
        pathParams: [],
        responseSchema: 'Post',
        statusCode: '200',
        useCollection: true,
      };

      const result = generateHandler(handler, 'postCollection');

      expect(result).toMatchSnapshot();
    });

    it('generates GET handler with path params', () => {
      const handler: HandlerModel = {
        isArray: false,
        method: 'get',
        mswPath: '*/posts/:id',
        name: 'getPostHandler',
        path: '/posts/{id}',
        pathParams: [{ name: 'id', type: 'string' }],
        responseSchema: 'Post',
        statusCode: '200',
        useCollection: true,
      };

      const result = generateHandler(handler, 'postCollection');

      expect(result).toMatchSnapshot();
    });

    it('generates POST handler', () => {
      const handler: HandlerModel = {
        isArray: false,
        method: 'post',
        mswPath: '*/posts',
        name: 'postPostsHandler',
        path: '/posts',
        pathParams: [],
        requestSchema: 'Post',
        responseSchema: 'Post',
        statusCode: '201',
        useCollection: true,
      };

      const result = generateHandler(handler, 'postCollection');

      expect(result).toMatchSnapshot();
    });

    it('generates PUT handler with params and request', () => {
      const handler: HandlerModel = {
        isArray: false,
        method: 'put',
        mswPath: '*/posts/:id',
        name: 'putPostHandler',
        path: '/posts/{id}',
        pathParams: [{ name: 'id', type: 'string' }],
        requestSchema: 'Post',
        responseSchema: 'Post',
        statusCode: '200',
        useCollection: true,
      };

      const result = generateHandler(handler, 'postCollection');

      expect(result).toMatchSnapshot();
    });

    it('generates DELETE handler', () => {
      const handler: HandlerModel = {
        isArray: false,
        method: 'delete',
        mswPath: '*/posts/:id',
        name: 'deletePostHandler',
        path: '/posts/{id}',
        pathParams: [{ name: 'id', type: 'string' }],
        statusCode: '204',
        useCollection: true,
      };

      const result = generateHandler(handler, 'postCollection');

      expect(result).toMatchSnapshot();
    });

    it('generates collection DELETE handler without params', () => {
      const handler: HandlerModel = {
        isArray: false,
        method: 'delete',
        mswPath: '*/posts',
        name: 'deletePostsHandler',
        path: '/posts',
        pathParams: [],
        statusCode: '204',
        useCollection: true,
      };

      const result = generateHandler(handler, 'postCollection');

      expect(result).toMatchSnapshot();
    });

    it('generates handler without collection', () => {
      const handler: HandlerModel = {
        isArray: false,
        method: 'get',
        mswPath: '*/health',
        name: 'getHealthHandler',
        path: '/health',
        pathParams: [],
        statusCode: '204',
        useCollection: false,
      };

      const result = generateHandler(handler);

      expect(result).toMatchSnapshot();
    });
  });

  describe('generateHandlerFile', () => {
    it('generates complete handler file with collection', () => {
      const file: HandlerFileModel = {
        collectionSchema: 'Post',
        fileName: 'posts.ts',
        filePath: 'src/mocks/generated/posts.ts',
        handlers: [
          {
            isArray: true,
            method: 'get',
            mswPath: '*/posts',
            name: 'getPostsHandler',
            path: '/posts',
            pathParams: [],
            responseSchema: 'Post',
            statusCode: '200',
            useCollection: true,
          },
          {
            isArray: false,
            method: 'post',
            mswPath: '*/posts',
            name: 'postPostsHandler',
            path: '/posts',
            pathParams: [],
            requestSchema: 'Post',
            responseSchema: 'Post',
            statusCode: '201',
            useCollection: true,
          },
        ],
        imports: [
          { from: '@msw/data', named: ['Collection'] },
          { from: 'msw/http', named: ['HttpResponse', 'http'] },
          { from: './schemas.ts', named: ['postSchema'] },
          {
            from: '../../generated/placeholderApi.ts',
            isType: true,
            named: ['Post'],
          },
        ],
        pathGroup: {
          fileName: 'posts',
          handlers: [],
          identifier: 'posts',
          key: '/posts',
          needsMapToQuery: true,
          pathParams: [],
        },
      };

      const result = generateHandlerFile(file);

      expect(result).toMatchSnapshot();
    });

    it('generates handler file without collection', () => {
      const file: HandlerFileModel = {
        fileName: 'health.ts',
        filePath: 'src/mocks/generated/health.ts',
        handlers: [
          {
            isArray: false,
            method: 'get',
            mswPath: '*/health',
            name: 'getHealthHandler',
            path: '/health',
            pathParams: [],
            statusCode: '204',
            useCollection: false,
          },
        ],
        imports: [{ from: 'msw/http', named: ['HttpResponse', 'http'] }],
        pathGroup: {
          fileName: 'health',
          handlers: [],
          identifier: 'health',
          key: '/health',
          needsMapToQuery: false,
          pathParams: [],
        },
      };

      const result = generateHandlerFile(file);

      expect(result).toMatchSnapshot();
    });
  });
});
