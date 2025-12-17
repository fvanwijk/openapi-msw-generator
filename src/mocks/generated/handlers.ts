import { delay } from 'msw';

import { postsHandlers } from './posts.ts';

const delayHandler = delay();

export const handlers = [delayHandler, ...postsHandlers];
