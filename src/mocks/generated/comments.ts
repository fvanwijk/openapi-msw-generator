import { Collection } from '@msw/data';
import { HttpResponse, http } from 'msw/http';

import { commentSchema } from './schemas.ts';
import type { Comment } from '../../generated/placeholderApi.ts';
import { mapToQueryCondition } from '../config/comments.ts';
import { createComment } from '../config/factories.ts';

export const commentCollection = new Collection({ schema: commentSchema });
await commentCollection.createMany(3, (i) => createComment({ id: String(i + 1) }, i));

export const getCommentHandler = http.get<{ id: string }, never, Comment>(
  '*comments/:id',
  async ({ params }) => {
    const item = commentCollection.findFirst((q) => q.where(mapToQueryCondition(params)));
    return item ? HttpResponse.json(item) : new HttpResponse(null, { status: 404 });
  },
);

export const commentsHandlers = [getCommentHandler];
