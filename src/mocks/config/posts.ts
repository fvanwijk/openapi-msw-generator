import type { Condition } from '@msw/data';
import type { PathParams } from 'msw';

import { createPost } from './factories.ts';
import type { Post } from '../../generated/placeholderApi.ts';
import { createSchema } from '../generated/schemas.ts';

// The type of the items in the collection. Extend it to store private fields:
// export type PostCollectionItem = Post & { ownerId: string };
export type PostCollectionItem = Post;

export const postSchema = createSchema<PostCollectionItem>();

export function seedPost(i: number): PostCollectionItem {
  return createPost({ id: String(i + 1) }, i);
}

export function mapToCollectionItem<
  TBody extends Partial<PostCollectionItem> = Partial<PostCollectionItem>,
>(body: TBody, _params?: PathParams): PostCollectionItem {
  return createPost(body);
  // Customize this function to merge path params into the collection item:
  // return createPost({ ...body, id: params?.id });
}

export function mapToQueryCondition(params: PathParams): Condition<PostCollectionItem> {
  return {
    ...(params.id !== undefined && { id: String(params.id) }),
  };
}
