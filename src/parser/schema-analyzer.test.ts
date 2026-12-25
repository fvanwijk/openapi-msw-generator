import { describe, expect, it } from 'vitest';

import { analyzeSchemas, collectDependencies, extractRefName } from './schema-analyzer';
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

      expect(analysis.usedSchemas.has('CreatePost')).toBe(true);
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

    it('infers schemas for delete-only nested resource handlers from the path', () => {
      const schemas = new Map<string, ParsedSchema>([
        ['comment', { name: 'comment', schema: { properties: {}, type: 'object' } }],
      ]);

      const handlers: ParsedHandler[] = [
        {
          isArray: false,
          method: 'delete',
          path: '/posts/{id}/comments',
          pathParams: [{ name: 'id', type: 'string' }],
          statusCode: '204',
        },
      ];

      const analysis = analyzeSchemas(schemas, handlers);

      expect(analysis.usedSchemas.has('comment')).toBe(true);
    });
  });

  describe('extractRefName', () => {
    it('extracts the schema name from a $ref string', () => {
      expect(extractRefName('#/components/schemas/User')).toBe('User');
      expect(extractRefName('#/components/schemas/user')).toBe('user');
      expect(extractRefName('#/components/schemas/Address')).toBe('Address');
      expect(extractRefName('User')).toBe('User');
    });
  });

  describe('collectDependencies', () => {
    it('collects direct $ref dependencies', () => {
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
        ['User', { name: 'User', schema: { properties: {}, type: 'object' } }],
      ]);
      const deps = collectDependencies(schemas.get('Post')!.schema, schemas);
      expect(deps.has('User')).toBe(true);
    });

    it('collects nested $ref dependencies recursively', () => {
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
      const deps = collectDependencies(schemas.get('Post')!.schema, schemas);
      expect(deps.has('User')).toBe(true);
      expect(deps.has('Address')).toBe(true);
    });
  });
});
