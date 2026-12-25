import { z } from "zod";

export const postSchema = z.object({
  body: z.string().min(1, "Body is required").max(1000, "Body is too long"),
  highlightedComment: z.string().min(1, "Comment is required"),
  id: z.string().optional(),
  title: z.string().min(1, "Title is required").max(200, "Title is too long"),
  userId: z.number().optional(),
});

export type PostFormData = z.infer<typeof postSchema>;
