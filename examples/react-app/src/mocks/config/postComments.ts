import type { Condition } from '@msw/data';
import type { PathParams } from 'msw';

import { createComment } from './factories.ts';
import type { CommentCollectionItem } from './postComments.seed.ts';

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
