import type { Condition } from '@msw/data';

import type { Comment } from '../../generated/placeholderApi.ts';

export const defaultComment = (
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  i?: number,
): Comment => ({
  body: 'body',
  email: 'email',
  id: 'id',
  name: 'name',
  postId: 'postId',
});

export function mapToQueryCondition(params: Record<string, string>): Condition<Comment> {
  return params as Condition<Comment>;
}
