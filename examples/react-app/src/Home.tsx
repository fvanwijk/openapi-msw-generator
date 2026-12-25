import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { Button } from "./components/Button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./components/Table";
import {
  getGetPostsIdQueryKey,
  getGetPostsQueryKey,
  useDeletePostsId,
  useGetPostsSuspense,
} from "./generated/placeholderApi";

export const Home = () => {
  const queryClient = useQueryClient();
  const { data } = useGetPostsSuspense();
  const {
    mutate: deletePost,
    isError: isDeleteError,
    isPending: isDeleting,
    variables: deleteVariables,
  } = useDeletePostsId({
    mutation: {
      onSuccess() {
        queryClient.invalidateQueries({ queryKey: getGetPostsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetPostsIdQueryKey() });
      },
    },
  });

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Posts</h1>

      {isDeleteError && (
        <p role="alert" className="mb-4 text-red-600">
          Could not delete the post. It may be locked.
        </p>
      )}

      <Table>
        <TableHead>
          <tr>
            <TableHeader>ID</TableHeader>
            <TableHeader>Title</TableHeader>
            <TableHeader>Body</TableHeader>
            <TableHeader>Author</TableHeader>
            <TableHeader> </TableHeader>
          </tr>
        </TableHead>
        <TableBody>
          {data.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4} className="text-center text-gray-500">
                No posts found.
              </TableCell>
            </TableRow>
          ) : (
            data.map((post) => (
              <TableRow key={post.id}>
                <TableCell className="whitespace-nowrap text-gray-900">
                  {post.id}
                </TableCell>
                <TableCell className="font-medium text-gray-900 underline hover:no-underline">
                  <Link to={`/posts/${post.id}`}>{post.title}</Link>
                </TableCell>
                <TableCell className="text-gray-600">{post.body}</TableCell>
                <TableCell className="text-gray-600">{post.user?.name}</TableCell>
                <TableCell className="text-gray-600">
                  <Button
                    disabled={isDeleting && deleteVariables?.id === post.id}
                    onClick={() => deletePost({ id: post.id! })}
                  >
                    Delete
                  </Button>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
};
