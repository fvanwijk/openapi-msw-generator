/**
 * Generated Standard Schema V1 definitions for @msw/data collections
 * These schemas define the structure and validation of mock data entities
 */

import type { Attachment, Comment, Post } from '../../generated/placeholderApi.ts';

export function createSchema<T>() {
  return {
    '~standard': {
      types: {} as { input: T; output: T },
      validate: (value: unknown) => {
        if (typeof value !== 'object' || value === null) {
          return { issues: [{ message: 'Expected an object' }] };
        }
        return { value: value as T };
      },
      vendor: 'msw-generator',
      version: 1,
    },
  } as const;
}

export const attachmentSchema = createSchema<Attachment>();
export const commentSchema = createSchema<Comment>();
export const postSchema = createSchema<Post>();
