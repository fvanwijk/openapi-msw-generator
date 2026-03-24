import { describe, expect, it } from 'vitest';

import { getResourceGroupKey, pathToFileName, pathToIdentifier } from './path-grouper.js';

describe('path-grouper', () => {
  describe('getResourceGroupKey', () => {
    it('keeps collection paths as-is', () => {
      expect(getResourceGroupKey('/posts', 'get')).toBe('/posts');
      expect(getResourceGroupKey('/users', 'get')).toBe('/users');
    });

    it('groups item paths with collection', () => {
      expect(getResourceGroupKey('/posts/{id}', 'get')).toBe('/posts');
      expect(getResourceGroupKey('/posts/:id', 'put')).toBe('/posts');
      expect(getResourceGroupKey('/users/{userId}', 'delete')).toBe('/users');
    });

    it('keeps POST paths as-is', () => {
      expect(getResourceGroupKey('/posts', 'post')).toBe('/posts');
      expect(getResourceGroupKey('/posts/{id}/comments', 'post')).toBe('/posts/:id/comments');
    });

    it('separates sub-resources', () => {
      expect(getResourceGroupKey('/posts/{id}/comments', 'get')).toBe('/posts/:id/comments');
      expect(getResourceGroupKey('/posts/{id}/author', 'get')).toBe('/posts/:id/author');
    });

    it('groups sub-resource items with their collection', () => {
      expect(getResourceGroupKey('/posts/{id}/comments/{commentId}', 'get')).toBe(
        '/posts/:id/comments',
      );
      expect(getResourceGroupKey('/posts/{id}/comments/{commentId}', 'delete')).toBe(
        '/posts/:id/comments',
      );
    });
  });

  describe('pathToIdentifier', () => {
    it('converts simple paths to identifiers', () => {
      expect(pathToIdentifier('/posts')).toBe('posts');
      expect(pathToIdentifier('/posts')).toBe('posts');
    });

    it('removes parameters and converts to camelCase', () => {
      expect(pathToIdentifier('/posts/:id/comments')).toBe('postsComments');
      expect(pathToIdentifier('/posts/{id}/author')).toBe('postsAuthor');
    });
  });

  describe('pathToFileName', () => {
    it('converts simple paths to camelCase file names', () => {
      expect(pathToFileName('/posts')).toBe('posts.ts');
      expect(pathToFileName('/posts')).toBe('posts.ts');
    });

    it('converts nested paths to camelCase file names', () => {
      expect(pathToFileName('/posts/:id/comments')).toBe('postsComments.ts');
      expect(pathToFileName('/posts/{id}/author')).toBe('postsAuthor.ts');
    });
  });
});
