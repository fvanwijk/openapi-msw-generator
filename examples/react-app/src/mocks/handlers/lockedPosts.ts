import type { PathParams } from 'msw';
import { HttpResponse, http } from 'msw/http';

import { mapToQueryCondition } from '../config/posts.ts';
import { postCollection } from '../generated/posts.ts';

// Adds a rule to generated handlers without changing them: when this returns nothing,
// MSW passes the request on to the next matching handler.
function rejectLockedPost({ params }: { params: PathParams }) {
  const post = postCollection.findFirst((q) => q.where(mapToQueryCondition(params)));
  if (post?.isLocked) {
    return new HttpResponse(null, { status: 403 });
  }
}

export const lockedPostsHandlers = [
  http.put('*/posts/:id', rejectLockedPost),
  http.patch('*/posts/:id', rejectLockedPost),
  http.delete('*/posts/:id', rejectLockedPost),
];
