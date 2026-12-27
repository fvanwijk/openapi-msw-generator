import { createComment } from './factories.ts';
import { mapToCollectionItem } from './posts.ts';
import type { Post } from '../../generated/placeholderApi.ts';
import { createSchema } from '../generated/schemas.ts';

// The type of the items in the collection. `isLocked` is a private field: the API types
// don't have it. See ../handlers/lockedPosts.ts for what it does.
export type PostCollectionItem = Post & { isLocked: boolean };

export const postSchema = createSchema<PostCollectionItem>();

const seeds: Partial<PostCollectionItem>[] = [
  {
    body: 'The backend is not ready, but the spec is. Time to generate some mocks.',
    category: 'tech',
    tags: ['featured'],
    title: 'Mocking an API before it exists',
    userId: 1,
  },
  {
    body: 'What happened when we cancelled every recurring meeting for five days.',
    category: 'lifestyle',
    tags: ['public'],
    title: 'A week without meetings',
    userId: 2,
  },
  {
    body: 'This post is locked, so changing or deleting it returns a 403.',
    category: 'education',
    isLocked: true,
    tags: ['archived'],
    title: 'House rules',
    userId: 1,
  },
];

export function seedPost(i: number): PostCollectionItem {
  const seed = seeds[i % seeds.length];
  const comment = createComment({ body: 'Thanks for sharing!' });

  return {
    ...mapToCollectionItem({
      ...seed,
      comments: [comment],
      highlightedComment: comment,
      id: String(i + 1),
    }),
    isLocked: seed.isLocked ?? false,
  };
}
