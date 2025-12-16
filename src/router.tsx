import { createBrowserRouter } from "react-router-dom";

import { Home } from "./Home";
import { Layout } from "./Layout";
import { PostDetail } from "./PostDetail";
import { Users } from "./Users";

export const router = createBrowserRouter([
  {
    children: [
      {
        children: [
          {
            element: <Home />,
            errorElement: (
              <div className="p-3">
                Oops! An error occurred while loading posts.
              </div>
            ),
            index: true,
          },
          {
            element: <PostDetail />,
            path: "posts/:id",
          },
          {
            element: <Users />,
            path: "users",
          },
        ],
        errorElement: (
          <div className="p-3">Oops! An error occurred while loading.</div>
        ),
      },
    ],
    element: <Layout />,
    path: "/",
  },
]);
