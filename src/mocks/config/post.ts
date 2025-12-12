import type { Condition } from "@msw/data";
import type { Post } from "../../generated/placeholderApi.ts";
import { defaultComment } from "./comment";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const defaultPost = (i?: number): Post => ({
  id: "id",
  title: "title",
  body: "body",
  userId: 0,
  highlightedComment: defaultComment(i),
  comments: [defaultComment(i)],
  isPublic: false,
  category: "tech",
  tags: ["draft"],
});

export function mapToQueryCondition(params: Record<string, string>): Condition<Post> {
  return {
    id: params.id,
  };
}
