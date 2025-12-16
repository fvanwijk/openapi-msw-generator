import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { useNavigate, useParams } from "react-router-dom";

import { Button } from "./components/Button";
import { Input } from "./components/Input";
import { Textarea } from "./components/Textarea";
import {
  useGetPostsIdSuspense,
  usePutPostsId,
} from "./generated/placeholderApi";
import { type PostFormData, postSchema } from "./schemas/postSchema";

export const PostDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: post } = useGetPostsIdSuspense(id!);
  const { mutateAsync: updatePost } = usePutPostsId();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
    reset,
  } = useForm<PostFormData>({
    resolver: zodResolver(postSchema),
  });

  // Reset for values when there is new data
  useEffect(() => {
    if (post && !isDirty) {
      reset({
        body: post.body || "",
        highlightedComment: post.highlightedComment.body,
        id: post.id,
        title: post.title || "",
        userId: post.userId === undefined ? undefined : +post.userId,
      });
    }
  }, [post, reset, isDirty]);

  const onSubmit = (data: PostFormData) =>
    updatePost(
      {
        data: {
          ...data,
          category: "tech",
          comments: [],
          highlightedComment: {
            ...post.highlightedComment,
            body: data.highlightedComment,
          },
          id: id!,
          isPublic: true,
          tags: ["archived"],
          userId: data.userId ?? 123,
        },
        id: id!,
      },
      {
        onSuccess: () => {
          navigate("/");
        },
      }
    );

  return (
    <div className="p-6 max-w-2xl">
      <h1 className="text-2xl font-bold mb-6">Edit Post</h1>

      <form onSubmit={handleSubmit(onSubmit)}>
        <Input
          label="Title"
          {...register("title")}
          error={errors.title?.message}
        />

        <Textarea
          label="Body"
          {...register("body")}
          error={errors.body?.message}
        />

        <Textarea
          label="Highlighted comment"
          {...register("highlightedComment")}
          error={errors.highlightedComment?.message}
        />

        <div className="flex gap-3">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Save Changes"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate("/")}
          >
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
};
