import { Collection } from '@msw/data';
import { HttpResponse, http } from 'msw/http';

import { commentSchema, seedComment } from '../config/postComments.seed.ts';
import { mapToQueryCondition } from '../config/postComments.ts';

export const commentCollection = new Collection({ schema: commentSchema });
await commentCollection.createMany(3, seedComment);

export const deletePostCommentsHandler = http.delete<{ id: string }, never, never>(
  '*/posts/:id/comments',
  async ({ params }) => {
    await commentCollection.deleteMany((q) => q.where(mapToQueryCondition(params)));
    return new HttpResponse(null, { status: 204 });
  },
);

export const postCommentsHandlers = [deletePostCommentsHandler];
