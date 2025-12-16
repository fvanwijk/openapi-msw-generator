import { Collection } from "@msw/data";
import { HttpResponse, http } from "msw";

import type { Post } from "../generated/placeholderApi.ts";
import { defaultPost, mapToQueryCondition } from "./config/post";
import { postSchema } from "./schemas";

export const createPost = (
  overrides: Partial<Post> = {},
  i?: number,
): Post => ({
  ...defaultPost(i),
  ...overrides,
});

export const postCollection = new Collection({ schema: postSchema });
postCollection.createMany(5, (i) => createPost({ id: String(i + 1) }, i));

export const getPostsHandler = http.get<never, never, Post[]>(
  "*/posts",
  async () => {
    return HttpResponse.json(postCollection.all());
  },
);

export const postPostsHandler = http.post<never, Post, Post>(
  "*/posts",
  async ({ request }) => {
    const body = await request.json();
    const created = await postCollection.create(createPost(body));
    return HttpResponse.json(created);
  },
);

export const getPostsIdHandler = http.get<{ id: string }, never, Post>(
  "*/posts/:id",
  async ({ params }) => {
    const item = await postCollection.findFirst((q) =>
      q.where(mapToQueryCondition(params)),
    );
    return item
      ? HttpResponse.json(item)
      : new HttpResponse(null, { status: 404 });
  },
);

export const putPostsIdHandler = http.put<{ id: string }, Post, Post>(
  "*/posts/:id",
  async ({ params, request }) => {
    const body = await request.json();
    const updated = await postCollection.update(
      (q) => q.where(mapToQueryCondition(params)),
      {
        data(item) {
          Object.assign(item, body);
        },
      },
    );
    return updated
      ? HttpResponse.json(updated as Post)
      : new HttpResponse(null, { status: 404 });
  },
);

export const deletePostsIdHandler = http.delete<{ id: string }>(
  "*/posts/:id",
  async ({ params }) => {
    await postCollection.delete((q) => q.where(mapToQueryCondition(params)));
    return new HttpResponse(null, { status: 204 });
  },
);

export const postHandlers = [
  getPostsHandler,
  postPostsHandler,
  getPostsIdHandler,
  putPostsIdHandler,
  deletePostsIdHandler,
];
