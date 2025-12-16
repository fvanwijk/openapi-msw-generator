import { delay, http } from 'msw';

import { postHandlers } from './post';
export const delayHandler = http.all('*', async () => {
  await delay();
});

export const handlers = [delayHandler, ...postHandlers];
