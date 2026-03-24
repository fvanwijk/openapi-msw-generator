import type { Condition } from '@msw/data';
import type { PathParams } from 'msw';

import { createComment } from './factories.ts';
import type { Comment } from '../../generated/placeholderApi.ts';

export function mapToCollectionItem<TBody extends Partial<Comment> = Partial<Comment>>(
  body: TBody,
  _params?: PathParams,
): Comment {
  return createComment(body);
  // Customize this function to merge path params into the collection item:
  // return createComment({ ...body, id: params?.id });
}

export function mapToQueryCondition(params: PathParams): Condition<Comment> {
  return {
    id: Array.isArray(params.id) ? params.id[0] : params.id,
  };
}
