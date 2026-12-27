import type { Condition } from '@msw/data';
import type { PathParams } from 'msw';

import { createPost } from './factories.ts';
import type { PostCollectionItem } from './posts.seed.ts';
import { findUser } from '../users.ts';

export function mapToCollectionItem<
  TBody extends Partial<PostCollectionItem> = Partial<PostCollectionItem>,
>(body: TBody, _params?: PathParams): PostCollectionItem {
  // Like a real API: embed the author, and don't let a client lock a post
  return { ...createPost({ ...body, user: findUser(body.userId) }), isLocked: false };
}

export function mapToQueryCondition(params: PathParams): Condition<PostCollectionItem> {
  return {
    ...(params.id !== undefined && { id: String(params.id) }),
  };
}
