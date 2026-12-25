import type { Condition } from '@msw/data';
import type { PathParams } from 'msw';

import { createComment } from './factories.ts';
import type { Comment } from '../../generated/placeholderApi.ts';
import { createSchema } from '../generated/schemas.ts';

// The type of the items in the collection. Extend it to store private fields:
// export type CommentCollectionItem = Comment & { ownerId: string };
export type CommentCollectionItem = Comment;

export const commentSchema = createSchema<CommentCollectionItem>();

export function seedComment(i: number): CommentCollectionItem {
  return createComment({ id: String(i + 1), postId: '1' }, i);
}

export function mapToCollectionItem<
  TBody extends Partial<CommentCollectionItem> = Partial<CommentCollectionItem>,
>(body: TBody, params?: PathParams): CommentCollectionItem {
  return createComment({
    ...body,
    ...(params?.id !== undefined && { postId: String(params.id) }),
  });
}

export function mapToQueryCondition(params: PathParams): Condition<CommentCollectionItem> {
  return {
    ...(params.id !== undefined && { postId: String(params.id) }),
  };
}
