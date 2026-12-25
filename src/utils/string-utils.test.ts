import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import {
  convertPathParams,
  extractPathParams,
  getCollectionName,
  getConfigFileName,
  getFactoryFunctionName,
  getHandlerName,
  getImportPath,
  getMapperFunctionName,
  getSchemaVariableName,
  normalizeSchemaName,
  toCamelCase,
  toKebabCase,
  toPascalCase,
} from './string-utils.js';

describe('string-utils', () => {
  describe('toCamelCase', () => {
    it('converts kebab-case to camelCase', () => {
      expect(toCamelCase('hello-world')).toBe('helloWorld');
      expect(toCamelCase('my-api-key')).toBe('myApiKey');
    });

    it('converts snake_case to camelCase', () => {
      expect(toCamelCase('foo_bar')).toBe('fooBar');
    });

    it('handles already camelCase strings', () => {
      expect(toCamelCase('alreadyCamel')).toBe('alreadyCamel');
    });

    it('handles PascalCase strings', () => {
      expect(toCamelCase('PascalCase')).toBe('pascalCase');
    });
  });

  describe('toPascalCase', () => {
    it('converts kebab-case to PascalCase', () => {
      expect(toPascalCase('hello-world')).toBe('HelloWorld');
      expect(toPascalCase('my-api-key')).toBe('MyApiKey');
    });

    it('converts camelCase to PascalCase', () => {
      expect(toPascalCase('helloWorld')).toBe('HelloWorld');
    });
  });

  describe('toKebabCase', () => {
    it('converts camelCase to kebab-case', () => {
      expect(toKebabCase('helloWorld')).toBe('hello-world');
    });

    it('converts PascalCase to kebab-case', () => {
      expect(toKebabCase('HelloWorld')).toBe('hello-world');
    });
  });

  describe('convertPathParams', () => {
    it('converts OpenAPI path params to MSW format', () => {
      expect(convertPathParams('/posts/{id}')).toBe('/posts/:id');
      expect(convertPathParams('/users/{userId}/posts/{postId}')).toBe(
        '/users/:userId/posts/:postId',
      );
    });
  });

  describe('extractPathParams', () => {
    it('extracts path parameters from OpenAPI format', () => {
      expect(extractPathParams('/posts/{id}')).toEqual(['id']);
      expect(extractPathParams('/users/{userId}/posts/{postId}')).toEqual(['userId', 'postId']);
    });

    it('extracts path parameters from MSW format', () => {
      expect(extractPathParams('/posts/:id')).toEqual(['id']);
    });

    it('returns empty array for paths without parameters', () => {
      expect(extractPathParams('/posts')).toEqual([]);
    });
  });

  describe('normalizeSchemaName', () => {
    it('removes periods from schema names', () => {
      expect(normalizeSchemaName('Api.Posts.Replies.GetById.Response')).toBe(
        'ApiPostsRepliesGetByIdResponse',
      );
      expect(normalizeSchemaName('user.profile')).toBe('userProfile');
    });

    it('returns unchanged name if no periods', () => {
      expect(normalizeSchemaName('Post')).toBe('Post');
      expect(normalizeSchemaName('UserProfile')).toBe('UserProfile');
    });
  });

  describe('getConfigFileName', () => {
    it('adds .ts extension to camelCase identifiers', () => {
      expect(getConfigFileName('posts')).toBe('posts.ts');
      expect(getConfigFileName('postsReplies')).toBe('postsReplies.ts');
      expect(getConfigFileName('usersPostsCommentAttachment')).toBe(
        'usersPostsCommentAttachment.ts',
      );
    });
  });

  describe('getFactoryFunctionName', () => {
    it('generates factory function names', () => {
      expect(getFactoryFunctionName('Post')).toBe('createPost');
      expect(getFactoryFunctionName('post')).toBe('createPost');
      expect(getFactoryFunctionName('ApiPostsGetResponse')).toBe(
        'createApiPostsGetResponse',
      );
    });
  });

  describe('getCollectionName', () => {
    it('generates collection variable names', () => {
      expect(getCollectionName('Post')).toBe('postCollection');
      expect(getCollectionName('post')).toBe('postCollection');
      expect(getCollectionName('ApiPostsGetResponse')).toBe(
        'apiPostsGetResponseCollection',
      );
    });
  });

  describe('getSchemaVariableName', () => {
    it('generates schema variable names', () => {
      expect(getSchemaVariableName('Post')).toBe('postSchema');
      expect(getSchemaVariableName('post')).toBe('postSchema');
      expect(getSchemaVariableName('ApiPostsGetResponse')).toBe(
        'apiPostsGetResponseSchema',
      );
    });
  });

  describe('getHandlerName', () => {
    it('generates handler function names', () => {
      expect(getHandlerName('get', 'posts')).toBe('getPostsHandler');
      expect(getHandlerName('post', 'posts')).toBe('postPostsHandler');
      expect(getHandlerName('get', 'posts-replies')).toBe('getPostsRepliesHandler');
    });
  });

  describe('getMapperFunctionName', () => {
    it('generates mapper function names', () => {
      expect(getMapperFunctionName('collection')).toBe('mapToCollectionItem');
      expect(getMapperFunctionName('query')).toBe('mapToQueryCondition');
    });
  });

  describe('getImportPath', () => {
    it('uses forward slashes on Windows', () => {
      const relative = vi.spyOn(path, 'relative').mockImplementation(path.win32.relative);

      expect(getImportPath('src/mocks/config', 'src/generated/api.ts')).toBe(
        '../../generated/api.ts',
      );
      relative.mockRestore();
    });

    it('starts a path in the same directory with ./', () => {
      expect(getImportPath('src/api', 'src/api/types.ts')).toBe('./types.ts');
    });
  });
});
