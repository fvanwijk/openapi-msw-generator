/**
 * Generated helper to create Standard Schema V1 definitions for @msw/data collections
 * The schemas themselves are in the editable files in ../config
 */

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
