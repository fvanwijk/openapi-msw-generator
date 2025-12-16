import { delay, http } from 'msw';

import { postsHandlers } from './posts';
export const delayHandler = http.all('*', async () => {
  await delay();
});

export const handlers = [delayHandler, ...postsHandlers];
