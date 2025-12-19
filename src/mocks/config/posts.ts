import type { Condition } from '@msw/data';
import type { PathParams } from 'msw';

import type { Comment, Post } from '../../generated/placeholderApi.ts';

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

export function createPost(overrides?: Partial<Post>, i?: number): Post {
  return {
    NullCommentOneOf: createComment({}, i),
    body: 'body',
    category: 'tech',
    comments: [createComment({}, i)],
    highlightedComment: createComment({}, i),
    id: 'id',
    isPublic: false,
    null: null,
    nullArray: ['nullArray'],
    nullArrayType: null,
    nullPrimitiveArrayType: 'nullPrimitiveArrayType',
    nullPrimitiveOneOf: 'nullPrimitiveOneOf',
    primitiveArray: ['primitiveArray'],
    tags: ['draft'],
    title: 'title',
    userId: 0,
    ...overrides,
  };
}

export function mapToCollectionItem<TBody = Partial<Post>>(
  body: TBody,
  _params?: PathParams,
): Post {
  return createPost(body as Partial<Post>);
  // Customize this function to merge path params into the collection item:
  // return createPost({ ...body, id: params?.id });
}

export function mapToQueryCondition(params: PathParams): Condition<Post> {
  return {
    id: Array.isArray(params.id) ? params.id[0] : params.id,
  };
}
