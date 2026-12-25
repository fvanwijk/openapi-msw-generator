import type { User } from '../generated/placeholderApi.ts';

export const users: User[] = [
  { email: 'ada@example.com', id: 1, name: 'Ada Lovelace', username: 'ada' },
  { email: 'grace@example.com', id: 2, name: 'Grace Hopper', username: 'grace' },
];

export const findUser = (id?: number) => users.find((user) => user.id === id);
