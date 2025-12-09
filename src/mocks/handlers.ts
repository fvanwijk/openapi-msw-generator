import { delay, http, HttpResponse } from "msw";
import { createPosts } from "./posts";
import type { Post } from "../generated/jSONPlaceholder";

const posts = createPosts();

export const handlers = [
  http.get("https://jsonplaceholder.typicode.com/posts", async () => {
    await delay();
    return HttpResponse.json(posts, { status: 200 });
  }),
  http.get(
    "https://jsonplaceholder.typicode.com/posts/:id",
    async ({ params }) => {
      await delay();
      const { id } = params;
      const post = posts.find((p) => p.id === Number(id));

      if (!post) {
        return HttpResponse.json({ error: "Post not found" }, { status: 404 });
      }

      return HttpResponse.json(post, { status: 200 });
    }
  ),
  http.put(
    "https://jsonplaceholder.typicode.com/posts/:id",
    async ({ params, request }) => {
      await delay();
      const { id } = params;
      const postIndex = posts.findIndex((p) => p.id === Number(id));

      if (postIndex === -1) {
        return HttpResponse.json({ error: "Post not found" }, { status: 404 });
      }

      const updatedData = (await request.json()) as Post;
      posts[postIndex] = { ...posts[postIndex], ...updatedData };

      return HttpResponse.json(posts[postIndex], { status: 200 });
    }
  ),
];
