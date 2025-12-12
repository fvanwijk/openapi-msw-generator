import type { Condition } from "@msw/data";
import type { Post } from "../../generated/placeholderApi.ts";
import { defaultComment } from "./comment";
import { defaultTag } from "./tag";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const defaultPost = (i?: number): Post => ({
  id: "",
  title: "",
  body: "",
  userId: "",
  highlightedComment: defaultComment(i),
  comments: [defaultComment(i)],
  isPublic: false,
  category: "tech",
  tags: [defaultTag(i)],
});

export function mapToQueryCondition(params: Record<string, string>): Condition<Post> {
  return {
    id: params.id,
  };
}
