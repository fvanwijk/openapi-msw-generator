import { Collection } from '@msw/data';
import { HttpResponse, http } from 'msw';

import { postSchema } from './schemas';
import type { Post } from '../../generated/placeholderApi.ts';
import { createPost, mapToCollectionItem, mapToQueryCondition } from '../config/posts';

export const postCollection = new Collection({ schema: postSchema });
await postCollection.createMany(5, (i) => createPost({ id: String(i + 1) }, i));

export const getPostsHandler = http.get<never, never, Post[]>('*/posts', async () => {
  return HttpResponse.json(postCollection.all());
});

export const postPostsHandler = http.post<never, Post, Post>('*/posts', async ({ request }) => {
  const body = await request.json();
  const created = await postCollection.create(mapToCollectionItem(body));
  return HttpResponse.json(created);
});

export const getPostsIdHandler = http.get<{ id: string }, never, Post>(
  '*/posts/:id',
  async ({ params }) => {
    const item = await postCollection.findFirst((q) => q.where(mapToQueryCondition(params)));
    return item ? HttpResponse.json(item) : new HttpResponse(null, { status: 404 });
  },
);

export const putPostsIdHandler = http.put<{ id: string }, Post, Post>(
  '*/posts/:id',
  async ({ params, request }) => {
    const body = await request.json();
    const updated = await postCollection.update((q) => q.where(mapToQueryCondition(params)), {
      data(item) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        item = mapToCollectionItem(body, params);
      },
    });
    return updated ? HttpResponse.json(updated as Post) : new HttpResponse(null, { status: 404 });
  },
);

export const deletePostsIdHandler = http.delete<{ id: string }, never>(
  '*/posts/:id',
  async ({ params }) => {
    await postCollection.delete((q) => q.where(mapToQueryCondition(params)));
    return new HttpResponse(null, { status: 204 });
  },
);

export const postsHandlers = [
  getPostsHandler,
  postPostsHandler,
  getPostsIdHandler,
  putPostsIdHandler,
  deletePostsIdHandler,
];
