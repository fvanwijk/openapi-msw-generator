import { setupWorker } from 'msw/browser';

import { handlers } from './generated/handlers';

export const worker = setupWorker(...handlers);
