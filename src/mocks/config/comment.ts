import type { Condition } from "@msw/data";
import type { Comment } from "../../generated/placeholderApi.ts";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const defaultComment = (i?: number): Comment => ({
  id: "id",
  postId: "postId",
  name: "name",
  email: "email",
  body: "body",
});

export function mapToQueryCondition(
  params: Record<string, string>,
): Condition<Comment> {
  return params as Condition<Comment>;
}
