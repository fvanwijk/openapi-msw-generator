import { describe, expect, it } from 'vitest';

import { getHandlerResourceName } from './buildPathGroupModels';

describe('getHandlerResourceName', () => {
  it('keeps collection routes plural', () => {
    expect(getHandlerResourceName('/posts')).toBe('posts');
  });

  it('singularizes item routes', () => {
    expect(getHandlerResourceName('/posts/{id}')).toBe('post');
  });

  it('singularizes only parent resources for nested collections', () => {
    expect(getHandlerResourceName('/posts/{id}/comments')).toBe('postComments');
  });

  it('singularizes each resource segment followed by a path param', () => {
    expect(getHandlerResourceName('/posts/{postId}/comments/{commentId}')).toBe('postComment');
  });
});
