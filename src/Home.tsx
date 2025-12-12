import { useGetPostsSuspense } from "./generated/placeholderApi";
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeader,
  TableCell,
} from "./components/Table";
import { Link } from "react-router-dom";

export const Home = () => {
  const { data } = useGetPostsSuspense();

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Posts</h1>

      <Table>
        <TableHead>
          <tr>
            <TableHeader>ID</TableHeader>
            <TableHeader>Title</TableHeader>
            <TableHeader>Body</TableHeader>
            <TableHeader>User ID</TableHeader>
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
                <TableCell className="text-gray-600">{post.userId}</TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
};
