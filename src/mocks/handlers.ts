import { delay, http, HttpResponse } from "msw";
import { createPosts } from "./posts";

export const handlers = [
  http.get("https://jsonplaceholder.typicode.com/posts", async () => {
    await delay();
    return HttpResponse.json(createPosts(), { status: 400 });
  }),
];
