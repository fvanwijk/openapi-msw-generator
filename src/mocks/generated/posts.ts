import { Collection } from '@msw/data';
import { HttpResponse, http } from 'msw/http';

import { postSchema } from './schemas.ts';
import type {
  Post,
  PostPatchRequest,
  PostPostRequest,
  PostPutRequest,
} from '../../generated/placeholderApi.ts';
import { createPost } from '../config/factories.ts';
import { mapToCollectionItem, mapToQueryCondition } from '../config/posts.ts';

export const postCollection = new Collection({ schema: postSchema });
await postCollection.createMany(3, (i) => createPost({ id: String(i + 1) }, i));

export const getPostsHandler = http.get<never, never, Post[]>('*/posts', async () => {
  const items = postCollection.findMany((q) => q.where({}));
  return HttpResponse.json(items);
});

export const postPostsHandler = http.post<never, PostPostRequest, Post>(
  '*/posts',
  async ({ request }) => {
    const body = await request.json();
    const created = await postCollection.create(mapToCollectionItem(body));
    return HttpResponse.json(created, { status: 205 });
  },
);

export const deletePostsHandler = http.delete<never, never, never>('*/posts', async () => {
  await postCollection.deleteMany((q) => q.where({}));
  return new HttpResponse(null, { status: 204 });
});

export const getPostHandler = http.get<{ id: string }, never, Post>(
  '*/posts/:id',
  async ({ params }) => {
    const item = postCollection.findFirst((q) => q.where(mapToQueryCondition(params)));
    return item ? HttpResponse.json(item) : new HttpResponse(null, { status: 404 });
  },
);

export const putPostHandler = http.put<{ id: string }, PostPutRequest, Post>(
  '*/posts/:id',
  async ({ params, request }) => {
    const body = await request.json();
    const result = await postCollection.update((q) => q.where(mapToQueryCondition(params)), {
      data(item) {
        const updated = mapToCollectionItem(body, params);
        Object.keys(item).forEach((key) => delete item[key as keyof typeof item]);
        Object.assign(item, updated);
      },
    });
    return result ? HttpResponse.json(result) : new HttpResponse(null, { status: 404 });
  },
);

export const patchPostHandler = http.patch<{ id: string }, PostPatchRequest, Post>(
  '*/posts/:id',
  async ({ params, request }) => {
    const body = await request.json();
    const result = await postCollection.update((q) => q.where(mapToQueryCondition(params)), {
      data(item) {
        const updated = mapToCollectionItem(body, params);
        Object.assign(item, updated);
      },
    });
    return result ? HttpResponse.json(result) : new HttpResponse(null, { status: 404 });
  },
);

export const deletePostHandler = http.delete<{ id: string }, never, never>(
  '*/posts/:id',
  async ({ params }) => {
    const result = await postCollection.delete((q) => q.where(mapToQueryCondition(params)));
    return result
      ? new HttpResponse(null, { status: 204 })
      : new HttpResponse(null, { status: 404 });
  },
);

export const postsHandlers = [
  getPostsHandler,
  postPostsHandler,
  deletePostsHandler,
  getPostHandler,
  putPostHandler,
  patchPostHandler,
  deletePostHandler,
];
