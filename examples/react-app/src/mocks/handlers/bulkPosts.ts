import { HttpResponse, http } from 'msw/http';

import type { PostBulkPostRequest } from '../../generated/placeholderApi.ts';
import { mapToCollectionItem } from '../config/posts.ts';
import { postCollection } from '../generated/posts.ts';

// POST /posts/bulk is in `ignoreEndpoints`, so it is written by hand. It uses the same
// collection and mapper as the generated handlers.
export const bulkPostsHandler = http.post<never, PostBulkPostRequest>(
  '*/posts/bulk',
  async ({ request }) => {
    const { posts } = await request.json();
    await postCollection.createMany(posts.length, (i) => mapToCollectionItem(posts[i]));
    return new HttpResponse(null, { status: 201 });
  },
);
