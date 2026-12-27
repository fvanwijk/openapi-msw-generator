import { Collection } from '@msw/data';
import { HttpResponse, http } from 'msw/http';

import type { Comment } from '../../generated/placeholderApi.ts';
import { commentSchema, seedComment } from '../config/comments.seed.ts';
import { mapToQueryCondition } from '../config/comments.ts';

export const commentCollection = new Collection({ schema: commentSchema });
await commentCollection.createMany(3, seedComment);

export const getCommentHandler = http.get<{ id: string }, never, Comment>(
  '*/comments/:id',
  async ({ params }) => {
    const item = commentCollection.findFirst((q) => q.where(mapToQueryCondition(params)));
    return item ? HttpResponse.json(item) : new HttpResponse(null, { status: 404 });
  },
);

export const commentsHandlers = [getCommentHandler];
