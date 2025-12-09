import { delay, http, HttpResponse } from "msw";
import { createPosts } from "./posts";

const posts = createPosts();

export const handlers = [
  http.get("https://jsonplaceholder.typicode.com/posts", async () => {
    await delay();
    return HttpResponse.json(posts, { status: 500 });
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

      return HttpResponse.json(post, { status: 500 });
    }
  ),
];
