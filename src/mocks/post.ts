import type { Post } from "../generated/jSONPlaceholder";
import { http, HttpResponse } from "msw";

export const createPost = (overrides: Partial<Post> = {}): Post => ({
  id: "",
  title: "",
  body: "",
  userId: "",
  ...overrides,
});

export const createPosts = (length = 3): Post[] =>
  Array.from({ length }, (_, i) => createPost({ id: String(i + 1) }));

export const getPostsHandler = http.get<never, never, Post[]>("*/posts", async ({ request }) => {

  return HttpResponse.json(createPosts());
});

export const postPostsHandler = http.post<never, Post, Post>("*/posts", async ({ request }) => {
  const body = await request.json();
  return HttpResponse.json(body);
});

export const getPostsIdHandler = http.get<{ id: string }, never, Post>("*/posts/:id", async ({ params, request }) => {
  const { id } = params;
  return HttpResponse.json(createPost({ id }));
});

export const putPostsIdHandler = http.put<{ id: string }, Partial<Post>, Post>("*/posts/:id", async ({ params, request }) => {
  const { id } = params;
  const body = await request.json();
  return HttpResponse.json(body);
});

export const postHandlers = [
  getPostsHandler,
  postPostsHandler,
  getPostsIdHandler,
  putPostsIdHandler,
];
