import type {
  Comment,
  Post,
  PostPatchRequest,
  PostPostRequest,
  PostPutRequest,
  User,
} from '../../generated/placeholderApi.ts';

export function createComment(overrides?: Partial<Comment>, i?: number): Comment {
  return {
    body: 'body',
    email: 'email',
    id: 'id',
    name: 'name',
    postId: 'postId',
    user: createUser({}, i),
    ...overrides,
  };
}

export function createPost(overrides?: Partial<Post>, i?: number): Post {
  return {
    attachment: new Blob(),
    body: 'body',
    category: 'tech',
    comments: [createComment({}, i)],
    highlightedComment: createComment({}, i),
    id: 'id',
    isPublic: false,
    tags: ['draft'],
    title: 'title',
    user: createUser({}, i),
    userId: 0,
    ...overrides,
  };
}

export function createPostPatchRequest(
  overrides?: Partial<PostPatchRequest>,
  i?: number,
): PostPatchRequest {
  return {
    body: 'body',
    category: 'tech',
    comments: [createComment({}, i)],
    highlightedComment: createComment({}, i),
    id: 'id',
    isPublic: false,
    tags: ['draft'],
    title: 'title',
    userId: 0,
    ...overrides,
  };
}

export function createPostPostRequest(
  overrides?: Partial<PostPostRequest>,
  i?: number,
): PostPostRequest {
  return {
    body: 'body',
    category: 'tech',
    comments: [createComment({}, i)],
    highlightedComment: createComment({}, i),
    id: 'id',
    isPublic: false,
    tags: ['draft'],
    title: 'title',
    userId: 0,
    ...overrides,
  };
}

export function createPostPutRequest(
  overrides?: Partial<PostPutRequest>,
  i?: number,
): PostPutRequest {
  return {
    body: 'body',
    category: 'tech',
    comments: [createComment({}, i)],
    highlightedComment: createComment({}, i),
    id: 'id',
    isPublic: false,
    tags: ['draft'],
    title: 'title',
    userId: 0,
    ...overrides,
  };
}

export function createUser(overrides?: Partial<User>, _i?: number): User {
  return {
    email: 'email',
    id: 0,
    name: 'name',
    username: 'username',
    ...overrides,
  };
}
