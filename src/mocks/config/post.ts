import type { Condition } from '@msw/data';

import type { Comment, Post, Tag } from '../../generated/placeholderApi.ts';

export function createComment(overrides?: Partial<Comment>, _i?: number): Comment {
  return {
    body: 'body',
    email: 'email',
    id: 'id',
    name: 'name',
    postId: 'postId',
    ...overrides,
  };
}

export function createTag(overrides?: Tag, _i?: number): Tag {
  return overrides ?? 'draft';
}

export function createPost(overrides?: Partial<Post>, i?: number): Post {
  return {
    body: 'body',
    category: 'tech',
    comments: [createComment({}, i)],
    highlightedComment: createComment({}, i),
    id: 'id',
    isPublic: false,
    tags: [createTag(undefined, i)],
    title: 'title',
    userId: 0,
    ...overrides,
  };
}

export function mapToCollectionItem<
  TBody = Partial<Post>,
  TParams extends Record<string, string> = Record<string, string>,
>(body: TBody, _params?: TParams): Post {
  return createPost(body as Partial<Post>);
  // Customize this function to merge path params into the collection item:
  // return createPost({ ...body, id: params?.id });
}

export function mapToQueryCondition(params: { id: string }): Condition<Post> {
  return {
    id: params.id,
  };
}
