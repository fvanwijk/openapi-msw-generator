import type { Condition } from '@msw/data';
import type { PathParams } from 'msw';

import { createComment } from './shared.ts';
import type { Attachment, Post } from '../../generated/placeholderApi.ts';

export function createAttachment(overrides?: Attachment, _i?: number): Attachment {
  return overrides ?? new Blob();
}

export function createPost(overrides?: Partial<Post>, i?: number): Post {
  return {
    attachment: new Blob(),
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
