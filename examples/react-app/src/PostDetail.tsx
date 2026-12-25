import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { useNavigate, useParams } from "react-router-dom";

import { Button } from "./components/Button";
import { Input } from "./components/Input";
import { Textarea } from "./components/Textarea";
import {
  getGetPostsIdQueryKey,
  getGetPostsQueryKey,
  useGetPostsIdSuspense,
  usePutPostsId,
} from "./generated/placeholderApi";
import { type PostFormData, postSchema } from "./schemas/postSchema";

export const PostDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: post } = useGetPostsIdSuspense(id!);
  const {
    mutate: updatePost,
    isError,
    isPending,
  } = usePutPostsId({
    mutation: {
      onSuccess() {
        queryClient.invalidateQueries({ queryKey: getGetPostsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetPostsIdQueryKey(id) });
      },
    },
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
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

      {isError && (
        <p role="alert" className="mb-4 text-red-600">
          Could not save the post. It may be locked.
        </p>
      )}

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
          <Button type="submit" disabled={isPending}>
            {isPending ? "Saving..." : "Save Changes"}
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
