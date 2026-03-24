import { delay, http } from 'msw';

import { attachmentsHandlers } from './attachments.ts';
import { commentsHandlers } from './comments.ts';
import { postsHandlers } from './posts.ts';

export const handlers = [
  http.all('*', async () => {
    await delay();
  }),
  ...postsHandlers,
  ...commentsHandlers,
  ...attachmentsHandlers,
];
