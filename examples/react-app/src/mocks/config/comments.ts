import type { Condition } from '@msw/data';
import type { PathParams } from 'msw';

import type { CommentCollectionItem } from './comments.seed.ts';
import { createComment } from './factories.ts';

export function mapToCollectionItem<
  TBody extends Partial<CommentCollectionItem> = Partial<CommentCollectionItem>,
>(body: TBody, _params?: PathParams): CommentCollectionItem {
  return createComment(body);
  // Customize this function to merge path params into the collection item:
  // return createComment({ ...body, id: params?.id });
}

export function mapToQueryCondition(params: PathParams): Condition<CommentCollectionItem> {
  return {
    ...(params.id !== undefined && { id: String(params.id) }),
  };
}
