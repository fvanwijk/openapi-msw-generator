export type PostStatus = 'draft' | 'published' | 'archived';

export interface Author {
  id?: string;
  name?: string;
}

export interface Tag {
  id?: string;
  label?: string;
}

export interface Post {
  id: string;
  title: string;
  status: PostStatus;
  author?: Author;
  tags?: Tag[];
  priority?: 'low' | 'medium' | 'high';
}
