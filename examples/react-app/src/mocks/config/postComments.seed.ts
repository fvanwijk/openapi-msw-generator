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
