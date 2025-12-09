import type { Post } from "../generated/jSONPlaceholder";

export const createPost = (overrides: Partial<Post> = {}): Post => ({
  userId: 1,
  id: 1,
  title: "First Mock Post",
  body: "This is the body of the first mock post. It contains some interesting content about testing.",
  ...overrides,
});

export const createPosts = (): Post[] => [
  createPost(),
  createPost({
    userId: 1,
    id: 2,
    title: "Second Mock Post",
    body: "This is the body of the second mock post. Mock Service Worker makes API mocking easy.",
  }),
  createPost({
    userId: 2,
    id: 3,
    title: "Third Mock Post",
    body: "This is the body of the third mock post. MSW intercepts network requests at the network level.",
  }),
  createPost({
    userId: 2,
    id: 4,
    title: "Fourth Mock Post",
    body: "This is the body of the fourth mock post. It works seamlessly with React and TypeScript.",
  }),
  createPost({
    userId: 3,
    id: 5,
    title: "Fifth Mock Post",
    body: "This is the body of the fifth mock post. Now you have complete control over your API responses.",
  }),
];
