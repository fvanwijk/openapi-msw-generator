import { describe, expect, it } from 'vitest';

import { parseOpenAPI } from './openapi-parser';
import type { OpenAPISpec } from './types';

describe('parser/openapi-parser', () => {
  describe('parseOpenAPI', () => {
    it('parses basic GET endpoint', () => {
      const spec: OpenAPISpec = {
        components: {
          schemas: {
            Post: {
              properties: {
                id: { type: 'string' },
                title: { type: 'string' },
              },
              type: 'object',
            },
          },
        },
        info: { title: 'Test API', version: '1.0.0' },
        openapi: '3.0.0',
        paths: {
          '/posts': {
            get: {
              operationId: 'getPosts',
              responses: {
                '200': {
                  content: {
                    'application/json': {
                      schema: {
                        items: { $ref: '#/components/schemas/Post' },
                        type: 'array',
                      },
                    },
                  },
                  description: 'Success',
                },
              },
            },
          },
        },
      };

      const result = parseOpenAPI(spec);

      expect(result.handlers).toHaveLength(1);
      expect(result.handlers[0]).toMatchObject({
        isArray: true,
        method: 'get',
        operationId: 'getPosts',
        path: '/posts',
        responseSchema: 'Post',
        statusCode: '200',
      });

      expect(result.schemas.size).toBe(1);
      expect(result.schemas.has('Post')).toBe(true);
    });

    it('parses POST endpoint with request body', () => {
      const spec: OpenAPISpec = {
        components: {
          schemas: {
            CreatePost: {
              properties: { title: { type: 'string' } },
              type: 'object',
            },
            Post: {
              properties: { id: { type: 'string' } },
              type: 'object',
            },
          },
        },
        info: { title: 'Test API', version: '1.0.0' },
        openapi: '3.0.0',
        paths: {
          '/posts': {
            post: {
              requestBody: {
                content: {
                  'application/json': {
                    schema: { $ref: '#/components/schemas/CreatePost' },
                  },
                },
              },
              responses: {
                '201': {
                  content: {
                    'application/json': {
                      schema: { $ref: '#/components/schemas/Post' },
                    },
                  },
                  description: 'Created',
                },
              },
            },
          },
        },
      };

      const result = parseOpenAPI(spec);

      expect(result.handlers).toHaveLength(1);
      expect(result.handlers[0]).toMatchObject({
        method: 'post',
        path: '/posts',
        requestSchema: 'CreatePost',
        responseSchema: 'Post',
        statusCode: '201',
      });
    });

    it('extracts path parameters', () => {
      const spec: OpenAPISpec = {
        components: {
          schemas: {
            Post: { properties: {}, type: 'object' },
          },
        },
        info: { title: 'Test API', version: '1.0.0' },
        openapi: '3.0.0',
        paths: {
          '/posts/{id}': {
            get: {
              responses: {
                '200': {
                  content: {
                    'application/json': {
                      schema: { $ref: '#/components/schemas/Post' },
                    },
                  },
                  description: 'Success',
                },
              },
            },
            parameters: [
              {
                in: 'path',
                name: 'id',
                required: true,
                schema: { type: 'string' },
              },
            ],
          },
        },
      };

      const result = parseOpenAPI(spec);

      expect(result.handlers[0].pathParams).toEqual([{ name: 'id', type: 'string' }]);
    });

    it('handles endpoints without response schemas', () => {
      const spec: OpenAPISpec = {
        info: { title: 'Test API', version: '1.0.0' },
        openapi: '3.0.0',
        paths: {
          '/posts/{id}': {
            delete: {
              responses: {
                '204': {
                  description: 'No Content',
                },
              },
            },
          },
        },
      };

      const result = parseOpenAPI(spec);

      expect(result.handlers).toHaveLength(1);
      expect(result.handlers[0]).toMatchObject({
        method: 'delete',
        responseSchema: undefined,
        statusCode: '204',
      });
    });

    it('extracts operation tags for handler filtering', () => {
      const spec: OpenAPISpec = {
        info: { title: 'Test API', version: '1.0.0' },
        openapi: '3.0.0',
        paths: {
          '/admin/reports': {
            get: {
              responses: {
                '200': {
                  description: 'Success',
                },
              },
              tags: ['admin', 'reports'],
            },
          },
        },
      };

      const result = parseOpenAPI(spec);

      expect(result.handlers).toHaveLength(1);
      expect(result.handlers[0].tags).toEqual(['admin', 'reports']);
    });
  });
});
