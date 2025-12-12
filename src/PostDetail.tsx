import { useParams, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useGetPostsIdSuspense,
  usePutPostsId,
} from "./generated/placeholderApi";
import { postSchema, type PostFormData } from "./schemas/postSchema";
import { Input } from "./components/Input";
import { Textarea } from "./components/Textarea";
import { Button } from "./components/Button";
import { useEffect } from "react";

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
        title: post.title || "",
        body: post.body || "",
        id: post.id,
        userId: post.userId === undefined ? undefined : +post.userId,
        highlightedComment: post.highlightedComment.body,
      });
    }
  }, [post, reset, isDirty]);

  const onSubmit = (data: PostFormData) =>
    updatePost(
      {
        id: id!,
        data: {
          ...data,
          id: id!,
          userId: data.userId ?? 123,
          highlightedComment: {
            ...post.highlightedComment,
            body: data.highlightedComment,
          },
          comments: [],
          isPublic: true,
          category: "tech",
          tags: ["archived"],
        },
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
