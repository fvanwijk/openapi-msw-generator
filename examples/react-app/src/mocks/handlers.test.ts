import { setupServer } from 'msw/node';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { seedPost } from './config/posts.seed.ts';
import { postCollection } from './generated/posts.ts';
import { handlers } from './handlers';
import {
  deletePostsId,
  getPosts,
  getPostsId,
  patchPostsId,
  postPosts,
  postPostsBulk,
  putPostsId,
} from '../generated/placeholderApi.ts';

const server = setupServer(...handlers);

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterAll(() => server.close());
beforeEach(async () => {
  postCollection.clear();
  await postCollection.createMany(3, seedPost);
});

const newPost = {
  body: 'Body',
  category: 'tech',
  comments: [],
  highlightedComment: {},
  id: '4',
  isPublic: true,
  tags: [],
  title: 'New post',
  userId: 2,
} satisfies Parameters<typeof postPosts>[0];

describe('generated handlers with edited config', () => {
  it('serves the seed data with the author embedded', async () => {
    const [post] = await getPosts();

    expect(post.title).toBe('Mocking an API before it exists');
    expect(post.user?.name).toBe('Ada Lovelace');
  });

  it('runs new posts through the custom mapper', async () => {
    const created = await postPosts(newPost);

    expect(created.user?.name).toBe('Grace Hopper');
    expect(await getPostsId('4')).toMatchObject({ isLocked: false, title: 'New post' });
  });
});

describe('hand-written handlers', () => {
  it('creates posts in bulk in the same collection', async () => {
    await postPostsBulk({ posts: [newPost, { ...newPost, id: '5' }] });

    expect(await getPosts()).toHaveLength(5);
    expect((await getPostsId('5')).user?.name).toBe('Grace Hopper');
  });

  it.each([
    ['PUT', () => putPostsId('3', newPost)],
    ['PATCH', () => patchPostsId('3', { title: 'Changed' })],
    ['DELETE', () => deletePostsId('3')],
  ])('rejects %s on a locked post', async (_method, request) => {
    await expect(request()).rejects.toHaveProperty('status', 403);

    expect((await getPostsId('3')).title).toBe('House rules');
  });

  it('passes changes to other posts on to the generated handlers', async () => {
    await patchPostsId('1', { title: 'Changed' });
    await deletePostsId('2');

    expect((await getPosts()).map(({ title }) => title)).toEqual(['Changed', 'House rules']);
  });
});
