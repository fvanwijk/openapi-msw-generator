import { delay } from 'msw';

import { commentsHandlers } from './comments.ts';
import { postsHandlers } from './posts.ts';

const delayHandler = delay();

export const handlers = [delayHandler, ...postsHandlers, ...commentsHandlers];
