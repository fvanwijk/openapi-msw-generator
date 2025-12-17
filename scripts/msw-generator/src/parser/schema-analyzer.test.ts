import { describe, expect, it } from 'vitest';

import { analyzeSchemas } from './schema-analyzer';
import type { ParsedHandler, ParsedSchema } from './types';

describe('parser/schema-analyzer', () => {
  describe('analyzeSchemas', () => {
    it('identifies response schemas', () => {
      const schemas = new Map<string, ParsedSchema>([
        ['Post', { name: 'Post', schema: { properties: {}, type: 'object' } }],
      ]);

      const handlers: ParsedHandler[] = [
        {
          isArray: false,
          method: 'get',
          path: '/posts',
          pathParams: [],
          responseSchema: 'Post',
          statusCode: '200',
        },
      ];

      const analysis = analyzeSchemas(schemas, handlers);

      expect(analysis.usedSchemas.has('Post')).toBe(true);
      expect(analysis.dependencies.get('Post')?.category).toBe('response');
      expect(analysis.dependencies.get('Post')?.needsConfig).toBe(true);
    });

    it('identifies POST request schemas as needing config', () => {
      const schemas = new Map<string, ParsedSchema>([
        ['CreatePost', { name: 'CreatePost', schema: { properties: {}, type: 'object' } }],
      ]);

      const handlers: ParsedHandler[] = [
        {
          isArray: false,
          method: 'post',
          path: '/posts',
          pathParams: [],
          requestSchema: 'CreatePost',
          statusCode: '201',
        },
      ];

      const analysis = analyzeSchemas(schemas, handlers);

      expect(analysis.dependencies.get('CreatePost')?.category).toBe('request');
      expect(analysis.dependencies.get('CreatePost')?.needsConfig).toBe(true);
    });

    it('identifies non-POST request schemas as not needing config', () => {
      const schemas = new Map<string, ParsedSchema>([
        ['UpdatePost', { name: 'UpdatePost', schema: { properties: {}, type: 'object' } }],
      ]);

      const handlers: ParsedHandler[] = [
        {
          isArray: false,
          method: 'put',
          path: '/posts/{id}',
          pathParams: [{ name: 'id', type: 'string' }],
          requestSchema: 'UpdatePost',
          statusCode: '200',
        },
      ];

      const analysis = analyzeSchemas(schemas, handlers);

      expect(analysis.dependencies.get('UpdatePost')?.needsConfig).toBe(false);
    });

    it('identifies shared schemas used 2+ times', () => {
      const schemas = new Map<string, ParsedSchema>([
        [
          'Post',
          {
            name: 'Post',
            schema: {
              properties: { author: { $ref: '#/components/schemas/User' } },
              type: 'object',
            },
          },
        ],
        [
          'Comment',
          {
            name: 'Comment',
            schema: {
              properties: { author: { $ref: '#/components/schemas/User' } },
              type: 'object',
            },
          },
        ],
        ['User', { name: 'User', schema: { properties: {}, type: 'object' } }],
      ]);

      const handlers: ParsedHandler[] = [
        {
          isArray: false,
          method: 'get',
          path: '/posts',
          pathParams: [],
          responseSchema: 'Post',
          statusCode: '200',
        },
        {
          isArray: false,
          method: 'get',
          path: '/comments',
          pathParams: [],
          responseSchema: 'Comment',
          statusCode: '200',
        },
      ];

      const analysis = analyzeSchemas(schemas, handlers);

      expect(analysis.sharedSchemas.has('User')).toBe(true);
      expect(analysis.dependencies.get('User')?.usageCount).toBe(2);
      expect(analysis.dependencies.get('User')?.needsConfig).toBe(true);
    });

    it('tracks schema dependencies recursively', () => {
      const schemas = new Map<string, ParsedSchema>([
        [
          'Post',
          {
            name: 'Post',
            schema: {
              properties: { author: { $ref: '#/components/schemas/User' } },
              type: 'object',
            },
          },
        ],
        [
          'User',
          {
            name: 'User',
            schema: {
              properties: { address: { $ref: '#/components/schemas/Address' } },
              type: 'object',
            },
          },
        ],
        ['Address', { name: 'Address', schema: { properties: {}, type: 'object' } }],
      ]);

      const handlers: ParsedHandler[] = [
        {
          isArray: false,
          method: 'get',
          path: '/posts',
          pathParams: [],
          responseSchema: 'Post',
          statusCode: '200',
        },
      ];

      const analysis = analyzeSchemas(schemas, handlers);

      expect(analysis.usedSchemas.has('Post')).toBe(true);
      expect(analysis.usedSchemas.has('User')).toBe(true);
      expect(analysis.usedSchemas.has('Address')).toBe(true);
      expect(analysis.dependencies.get('Post')?.dependencies).toContain('User');
      expect(analysis.dependencies.get('User')?.dependencies).toContain('Address');
    });
  });
});
