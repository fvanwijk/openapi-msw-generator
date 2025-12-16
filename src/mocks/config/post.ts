import type { Condition } from "@msw/data";

import { defaultComment } from "./comment";
import type { Post } from "../../generated/placeholderApi.ts";

export const defaultPost = (i?: number): Post => ({
  body: "body",
  category: "tech",
  comments: [defaultComment(i)],
  highlightedComment: defaultComment(i),
  id: "id",
  isPublic: false,
  tags: ["draft"],
  title: "title",
  userId: 0,
});

export function mapToQueryCondition(
  params: Record<string, string>,
): Condition<Post> {
  return {
    id: params.id,
  };
}
