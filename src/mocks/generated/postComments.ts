import { Collection } from '@msw/data';
import { HttpResponse, http } from 'msw/http';

import { commentSchema, mapToQueryCondition, seedComment } from '../config/postComments.ts';

export const commentCollection = new Collection({ schema: commentSchema });
await commentCollection.createMany(3, seedComment);

export const deletePostCommentsHandler = http.delete<{ id: string }, never, never>(
  '*/posts/:id/comments',
  async ({ params }) => {
    const result = await commentCollection.delete((q) => q.where(mapToQueryCondition(params)));
    return result
      ? new HttpResponse(null, { status: 204 })
      : new HttpResponse(null, { status: 404 });
  },
);

export const postCommentsHandlers = [deletePostCommentsHandler];
