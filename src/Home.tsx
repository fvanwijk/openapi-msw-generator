import { useGetPosts } from "./generated/jSONPlaceholder";
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeader,
  TableCell,
} from "./components/Table";

export const Home = () => {
  const { data, isLoading, isError } = useGetPosts();

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Posts</h1>

      <Table>
        <TableHead>
          <tr>
            <TableHeader>ID</TableHeader>
            <TableHeader>Title</TableHeader>
            <TableHeader>Body</TableHeader>
          </tr>
        </TableHead>
        <TableBody>
          {isLoading ? (
            <TableRow>
              <TableCell colSpan={3} className="text-center">
                Loading...
              </TableCell>
            </TableRow>
          ) : isError ? (
            <TableRow>
              <TableCell colSpan={3} className="text-center text-red-600">
                Error loading posts.
              </TableCell>
            </TableRow>
          ) : !data || data.length === 0 ? (
            <TableRow>
              <TableCell colSpan={3} className="text-center text-gray-500">
                No posts found.
              </TableCell>
            </TableRow>
          ) : (
            data.map((post) => (
              <TableRow key={post.id}>
                <TableCell className="whitespace-nowrap text-gray-900">
                  {post.id}
                </TableCell>
                <TableCell className="font-medium text-gray-900">
                  {post.title}
                </TableCell>
                <TableCell className="text-gray-600">{post.body}</TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
};
