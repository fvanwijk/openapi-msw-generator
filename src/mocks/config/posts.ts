import type { Condition } from '@msw/data';
import type { PathParams } from 'msw';

import { createPost } from './factories.ts';
import type { Post, PostPatchRequest, PostPutRequest } from '../../generated/placeholderApi.ts';

export function mapToCollectionItem<
  TBody extends Partial<PostPutRequest | PostPatchRequest> = Partial<
    PostPutRequest | PostPatchRequest
  >,
>(body: TBody, _params?: PathParams): PostPutRequest | PostPatchRequest {
  return createPost(body);
  // Customize this function to merge path params into the collection item:
  // return createPost({ ...body, id: params?.id });
}

export function mapToQueryCondition(params: PathParams): Condition<Post> {
  return {
    id: Array.isArray(params.id) ? params.id[0] : params.id,
  };
}
