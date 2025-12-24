import { delay } from 'msw';

import { attachmentsHandlers } from './attachments.ts';
import { commentsHandlers } from './comments.ts';
import { postsHandlers } from './posts.ts';

const delayHandler = delay();

export const handlers = [
  delayHandler,
  ...postsHandlers,
  ...commentsHandlers,
  ...attachmentsHandlers,
];
