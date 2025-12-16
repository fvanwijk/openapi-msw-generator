import type { Condition } from '@msw/data';

import type { Comment, Post } from '../../generated/placeholderApi.ts';

export const createComment = (
  overrides: Partial<Comment> = {},
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  i?: number,
): Comment => ({
  body: 'body',
  email: 'email',
  id: 'id',
  name: 'name',
  postId: 'postId',
  ...overrides,
});

export const createPost = (
  overrides: Partial<Post> = {},

  i?: number,
): Post => ({
  body: 'body',
  category: 'tech',
  comments: [createComment({}, i)],
  highlightedComment: createComment({}, i),
  id: 'id',
  isPublic: false,
  tags: ['draft'],
  title: 'title',
  userId: 0,
  ...overrides,
});

export function mapToQueryCondition(params: Record<string, string>): Condition<Post> {
  return {
    id: params.id,
  };
}

export function mapToCollectionItem<
  TBody = Partial<Post>,
  TParams extends Record<string, string> = Record<string, string>,
>(
  body: TBody,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  params?: TParams,
): Post {
  return createPost(body as Partial<Post>);
}
