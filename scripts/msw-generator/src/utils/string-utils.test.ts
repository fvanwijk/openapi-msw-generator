import { describe, expect, it } from 'vitest';

import {
  convertPathParams,
  extractPathParams,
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
});
