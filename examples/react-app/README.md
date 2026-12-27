# Example: React app

A small app that edits blog posts. It has no backend: in development all requests are answered by MSW.

```bash
# from the repository root
npm install
npm run dev -w examples/react-app
```

[openapi.json](openapi.json) is the source for both the API client and the mocks:

| Command                | Tool                       | Output                                 |
| ---------------------- | -------------------------- | -------------------------------------- |
| `npm run generate:api` | [orval](https://orval.dev) | Types and React Query hooks            |
| `npm run generate:msw` | openapi-msw-generator      | MSW handlers in [src/mocks](src/mocks) |

The generator uses the types that orval creates.

## Which mock code is whose

| Path                                                                     | Written by             | On regeneration             |
| ------------------------------------------------------------------------ | ---------------------- | --------------------------- |
| [src/mocks/generated](src/mocks/generated)                               | Generator              | Rewritten                   |
| [src/mocks/config](src/mocks/config)                                     | Generator, then edited | Kept, missing code is added |
| [src/mocks/handlers](src/mocks/handlers), [users.ts](src/mocks/users.ts) | Hand                   | Not touched                 |

## What was edited by hand

- [config/posts.seed.ts](src/mocks/config/posts.seed.ts): readable seed data and a private `isLocked` field.
- [config/posts.ts](src/mocks/config/posts.ts): a mapper that embeds the author. The files of the other resources in `config/` are still as scaffolded.
- [handlers/bulkPosts.ts](src/mocks/handlers/bulkPosts.ts): `POST /posts/bulk`, which is in `ignoreEndpoints`.
- [handlers/lockedPosts.ts](src/mocks/handlers/lockedPosts.ts): returns 403 when a locked post is changed or deleted, and leaves everything else to the generated handlers. Try it on the post "House rules".

[handlers.test.ts](src/mocks/handlers.test.ts) tests all of this with `msw/node`:

```bash
npm test -w examples/react-app
```
