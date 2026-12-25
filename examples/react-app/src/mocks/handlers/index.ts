import { bulkPostsHandler } from './bulkPosts.ts';
import { lockedPostsHandlers } from './lockedPosts.ts';
import { handlers as generatedHandlers } from '../generated/handlers.ts';

// The first handler that returns a response wins, so the hand-written ones go first
export const handlers = [bulkPostsHandler, ...lockedPostsHandlers, ...generatedHandlers];
