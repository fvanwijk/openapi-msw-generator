import type { Condition } from "@msw/data";
import type { Tag } from "../../generated/placeholderApi.ts";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const defaultTag = (i?: number): Tag => "draft";

export function mapToQueryCondition(params: Record<string, string>): Condition<Tag> {
  return params as any;
}
