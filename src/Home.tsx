import { useGetPosts } from "./generated/jSONPlaceholder";

export const Home = () => {
  const { data } = useGetPosts();

  return (
    <div className="p-3">
      <h1 className="text-2xl">Home</h1>
    </div>
  );
};
