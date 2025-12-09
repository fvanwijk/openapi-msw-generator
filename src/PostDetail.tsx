import { useParams } from "react-router-dom";
import { useGetPostsIdSuspense } from "./generated/jSONPlaceholder";

export const PostDetail = () => {
  const { id } = useParams<{ id: string }>();
  const { data: post } = useGetPostsIdSuspense(id!);

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold">{post.title}</h1>
    </div>
  );
};
