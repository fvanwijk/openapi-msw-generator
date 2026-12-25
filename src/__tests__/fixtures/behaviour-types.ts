export interface Post {
  id: string;
  title: string;
  body: string;
}

export interface PostRequest {
  title: string;
}

export interface PostPatch {
  title?: string;
}

export interface Comment {
  id: string;
  postId: string;
  text: string;
}

export interface CommentRequest {
  text: string;
}

export interface Created {
  createdId: string;
}

export interface Setting {
  theme: string;
}

export interface UserProfile {
  id: string;
}

export type Maybe = { id: string } | null;
