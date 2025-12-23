import { Collection } from '@msw/data';
import { HttpResponse, http } from 'msw';

import { postSchema } from './schemas.ts';
import type { Post, PostRequest } from '../../generated/placeholderApi.ts';
import { createPost } from '../config/factories.ts';
import { mapToCollectionItem, mapToQueryCondition } from '../config/posts.ts';

export const postCollection = new Collection({ schema: postSchema });
await postCollection.createMany(3, (i) => createPost({ id: String(i + 1) }, i));

export const getPostsHandler = http.get<never, never, Post[]>('*/posts', async () => {
  const items = postCollection.findMany((q) => q.where({}));
  return HttpResponse.json(items);
});

export const postPostsHandler = http.post<never, PostRequest, Post>(
  '*/posts',
  async ({ request }) => {
    const body = await request.json();
    const created = await postCollection.create(mapToCollectionItem(body));
    return HttpResponse.json(created, { status: 205 });
  },
);

export const getPostHandler = http.get<{ id: string }, never, Post>(
  '*/posts/:id',
  async ({ params }) => {
    const item = postCollection.findFirst((q) => q.where(mapToQueryCondition(params)));
    if (!item) {
      return new HttpResponse(null, { status: 404 });
    }
    return HttpResponse.json(item);
  },
);

export const putPostHandler = http.put<{ id: string }, PostRequest, Post>(
  '*/posts/:id',
  async ({ params, request }) => {
    const body = await request.json();
    const result = await postCollection.update((q) => q.where(mapToQueryCondition(params)), {
      data(item) {
        const updated = mapToCollectionItem(body, params);
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        item = updated;
      },
    });
    if (!result) {
      return new HttpResponse(null, { status: 404 });
    }
    return HttpResponse.json(mapToCollectionItem(body, params));
  },
);

export const deletePostHandler = http.delete<{ id: string }, never, never>(
  '*/posts/:id',
  async ({ params }) => {
    const result = await postCollection.delete((q) => q.where(mapToQueryCondition(params)));
    if (!result) {
      return new HttpResponse(null, { status: 404 });
    }
    return new HttpResponse(null, { status: 204 });
  },
);

export const postsHandlers = [
  getPostsHandler,
  postPostsHandler,
  getPostHandler,
  putPostHandler,
  deletePostHandler,
];
