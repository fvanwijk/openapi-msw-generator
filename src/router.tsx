import { createBrowserRouter } from "react-router-dom";
import { Layout } from "./Layout";
import { Home } from "./Home";
import { PostDetail } from "./PostDetail";
import { Users } from "./Users";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    children: [
      {
        errorElement: (
          <div className="p-3">Oops! An error occurred while loading.</div>
        ),
        children: [
          {
            index: true,
            element: <Home />,
            errorElement: (
              <div className="p-3">
                Oops! An error occurred while loading posts.
              </div>
            ),
          },
          {
            path: "posts/:id",
            element: <PostDetail />,
          },
          {
            path: "users",
            element: <Users />,
          },
        ],
      },
    ],
  },
]);
