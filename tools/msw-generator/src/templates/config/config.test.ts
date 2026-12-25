import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  generateConfigFile,
  generateConverter,
  generateFactoriesFile,
  generateFactory,
  generateMapper,
} from './config';
import type { ConfigFileModel, FactoriesFileModel, SchemaModel } from '../../model/types.js';

describe('templates/config', () => {
  describe('generateFactoriesFile without force', () => {
    const file: FactoriesFileModel = {
      fileName: 'factories.ts',
      filePath: 'does-not-exist/factories.ts',
      imports: [{ from: './api.ts', isType: true, named: ['Post', 'User'] }],
      schemas: [
        { dependencies: [], name: 'Post', properties: {}, tsType: 'Post', type: 'object' },
        { dependencies: [], name: 'User', properties: {}, tsType: 'User', type: 'object' },
      ],
    };

    it('imports the types when creating a new file', () => {
      expect(generateFactoriesFile(file, false)).toContain(
        "import type { Post, User } from './api.ts';",
      );
    });

    it('only adds type imports that the existing file does not have', () => {
      const dir = mkdtempSync(join(tmpdir(), 'factories-'));
      const filePath = join(dir, 'factories.ts');
      writeFileSync(
        filePath,
        `import type { Post } from './api.ts';

export function createPost(): Post {
  return { id: 'custom' };
}`,
      );

      const result = generateFactoriesFile({ ...file, filePath }, false);
      rmSync(dir, { recursive: true });

      expect(result).toContain("import type { User } from './api.ts';");
      expect(result).toContain("import type { Post } from './api.ts';");
      expect(result).not.toContain('import type { Post, User }');
      expect(result).toContain("return { id: 'custom' };");
    });
  });

  describe('generateFactory', () => {
    it('never returns null for a nullable object schema', () => {
      const schema: SchemaModel = {
        dependencies: [],
        name: 'Maybe',
        nullable: true,
        properties: { id: { name: 'id', type: 'string' } },
        tsType: 'Maybe',
        type: 'object',
      };

      expect(generateFactory(schema)).toContain('): NonNullable<Maybe> {');
      expect(
        generateConfigFile({ fileName: 'maybes.ts', filePath: '', imports: [], schema }),
      ).toContain('export type MaybeCollectionItem = NonNullable<Maybe>;');
    });

    it('generates factory for simple object type', () => {
      const schema: SchemaModel = {
        dependencies: [],
        name: 'post',
        properties: {
          id: { name: 'id', type: 'string' },
        },
        tsType: 'Post',
        type: 'object',
      };

      const result = generateFactory(schema);

      expect(result).toMatchInlineSnapshot(`
        "export function createPost(overrides?: Partial<Post>, _i?: number): Post {
          return {
            id: 'id',
            ...overrides,
          };
        }"
      `);
    });

    it('generates factory for object type with refs', () => {
      const schema: SchemaModel = {
        dependencies: [],
        name: 'post',
        properties: {
          comments: { isArray: true, name: 'comments', ref: 'Comment', type: 'ref' },
          count: { name: 'count', type: 'number' },
          id: { name: 'id', type: 'string' },
          status: { enum: ['draft', 'published'], name: 'status', type: 'enum' },
          title: { name: 'title', type: 'string' },
        },
        tsType: 'Post',
        type: 'object',
      };

      const result = generateFactory(schema);

      expect(result).toMatchInlineSnapshot(`
        "export function createPost(overrides?: Partial<Post>, i?: number): Post {
          return {
            comments: [createComment({}, i)],
            count: 0,
            id: 'id',
            status: 'draft',
            title: 'title',
            ...overrides,
          };
        }"
      `);
    });

    it('generates factory for object with array of enum refs using _i', () => {
      const schema: SchemaModel = {
        dependencies: [],
        name: 'size',
        properties: {
          unit: {
            enum: ['Large', 'Small'],
            isArray: false,
            name: 'unit',
            ref: 'SizeUnit',
            type: 'enum',
          },
          value: { name: 'value', type: 'number' },
        },
        tsType: 'Size',
        type: 'object',
      };

      const result = generateFactory(schema);

      expect(result).toMatchInlineSnapshot(`
        "export function createSize(overrides?: Partial<Size>, _i?: number): Size {
          return {
            unit: 'Large',
            value: 0,
            ...overrides,
          };
        }"
      `);
    });

    it('generates factory for object with array of primitives using _i', () => {
      const schema: SchemaModel = {
        dependencies: [],
        name: 'post',
        properties: {
          tags: { isArray: true, name: 'tags', type: 'string' },
          title: { name: 'title', type: 'string' },
        },
        tsType: 'Post',
        type: 'object',
      };

      const result = generateFactory(schema);

      expect(result).toMatchInlineSnapshot(`
        "export function createPost(overrides?: Partial<Post>, _i?: number): Post {
          return {
            tags: ['tags'],
            title: 'title',
            ...overrides,
          };
        }"
      `);
    });

    it('generates factory for array type', () => {
      const schema: SchemaModel = {
        dependencies: [],
        name: 'tags',
        tsType: 'Tags',
        type: 'array',
      };

      const result = generateFactory(schema);

      expect(result).toMatchInlineSnapshot(`
        "export function createTags(count: number = 3): Tags[] {
          return Array.from({ length: count }, (_, i) => ({} as Tags));
        }"
      `);
    });

    it('generates no factory for string type', () => {
      const schema: SchemaModel = {
        dependencies: [],
        name: 'name',
        tsType: 'Name',
        type: 'string',
      };

      const result = generateFactory(schema);

      expect(result).toEqual('');
    });

    it('generates no factory for enum type', () => {
      const schema: SchemaModel = {
        dependencies: [],
        enumValues: ['draft', 'published', 'archived'],
        name: 'status',
        tsType: 'Status',
        type: 'enum',
      };

      const result = generateFactory(schema);

      expect(result).toEqual('');
    });

    it('generates no factory for binary type', () => {
      const schema: SchemaModel = {
        dependencies: [],
        name: 'file',
        tsType: 'File',
        type: 'binary',
      };

      const result = generateFactory(schema);

      expect(result).toEqual('');
    });
  });

  describe('generateMapper', () => {
    it('generates mapToCollectionItem function', () => {
      const schema: SchemaModel = {
        dependencies: [],
        name: 'post',
        tsType: 'Post',
        type: 'object',
      };

      const result = generateMapper(schema);

      expect(result).toMatchInlineSnapshot(`
        "export function mapToCollectionItem<TBody extends Partial<PostCollectionItem> = Partial<PostCollectionItem>>(
          body: TBody,
          _params?: PathParams,
        ): PostCollectionItem {
          return createPost(body);
          // Customize this function to merge path params into the collection item:
          // return createPost({ ...body, id: params?.id });
        }"
      `);
    });
  });

  describe('generateConverter', () => {
    it('generates mapToQueryCondition for string param', () => {
      const schema: SchemaModel = {
        dependencies: [],
        name: 'post',
        properties: {
          id: { name: 'id', type: 'string' },
          title: { name: 'title', type: 'string' },
        },
        tsType: 'Post',
        type: 'object',
      };

      const result = generateConverter(schema, [{ name: 'id', type: 'string' }]);

      expect(result).toMatchInlineSnapshot(`
        "export function mapToQueryCondition(params: PathParams): Condition<PostCollectionItem> {
          return {
            id: (Array.isArray(params.id) ? params.id[0] : params.id),
          };
        }"
      `);
    });

    it('generates mapToQueryCondition for number param', () => {
      const schema: SchemaModel = {
        dependencies: [],
        name: 'post',
        properties: {
          count: { name: 'count', type: 'number' },
        },
        tsType: 'Post',
        type: 'object',
      };

      const result = generateConverter(schema, [{ name: 'count', type: 'number' }]);

      expect(result).toMatchInlineSnapshot(`
        "export function mapToQueryCondition(params: PathParams): Condition<PostCollectionItem> {
          return {
            count: Number((Array.isArray(params.count) ? params.count[0] : params.count)),
          };
        }"
      `);
    });

    it('generates mapToQueryCondition for multiple params', () => {
      const schema: SchemaModel = {
        dependencies: [],
        name: 'comment',
        properties: {
          commentId: { name: 'commentId', type: 'number' },
          postId: { name: 'postId', type: 'string' },
          text: { name: 'text', type: 'string' },
        },
        tsType: 'Comment',
        type: 'object',
      };

      const result = generateConverter(schema, [
        { name: 'postId', type: 'string' },
        { name: 'commentId', type: 'integer' },
      ]);

      expect(result).toMatchInlineSnapshot(`
        "export function mapToQueryCondition(params: PathParams): Condition<CommentCollectionItem> {
          return {
            postId: (Array.isArray(params.postId) ? params.postId[0] : params.postId),
            commentId: Number((Array.isArray(params.commentId) ? params.commentId[0] : params.commentId)),
          };
        }"
      `);
    });

    it('returns empty string for no params', () => {
      const schema: SchemaModel = {
        dependencies: [],
        name: 'post',
        tsType: 'Post',
        type: 'object',
      };

      const result = generateConverter(schema, []);

      expect(result).toBe('');
    });

    it('returns empty object when params do not match schema properties', () => {
      const schema: SchemaModel = {
        dependencies: [],
        name: 'post',
        properties: {
          body: { name: 'body', type: 'string' },
          title: { name: 'title', type: 'string' },
        },
        tsType: 'Post',
        type: 'object',
      };

      const result = generateConverter(schema, [{ name: 'userId', type: 'string' }]);

      expect(result).toContain('return {};');
      expect(result).toContain('_params: PathParams');
    });

    it('only maps params that exist in schema properties', () => {
      const schema: SchemaModel = {
        dependencies: [],
        name: 'comment',
        properties: {
          postId: { name: 'postId', type: 'string' },
          text: { name: 'text', type: 'string' },
        },
        tsType: 'Comment',
        type: 'object',
      };

      const result = generateConverter(schema, [
        { name: 'postId', type: 'string' },
        { name: 'userId', type: 'string' },
      ]);

      expect(result).toContain('Array.isArray(params.postId) ? params.postId[0] : params.postId');
      expect(result).not.toContain('userId');
    });
  });

  describe('generateConfigFile', () => {
    it('generates complete config file', () => {
      const file: ConfigFileModel = {
        fileName: 'post.ts',
        filePath: 'src/mocks/config/post.ts',
        imports: [
          {
            from: '../../generated/placeholderApi.ts',
            isType: true,
            named: ['Post'],
          },
        ],
        schema: {
          dependencies: [],
          name: 'post',
          properties: {
            id: { name: 'id', type: 'string' },
            title: { name: 'title', type: 'string' },
          },
          tsType: 'Post',
          type: 'object',
        },
      };

      const pathParams = [{ name: 'id', type: 'string' }];
      const result = generateConfigFile(file, pathParams);

      expect(result).toMatchInlineSnapshot(`
        "import type { Post } from '../../generated/placeholderApi.ts';

        // The type of the items in the collection. Extend it to store private fields:
        // export type PostCollectionItem = Post & { ownerId: string };
        export type PostCollectionItem = Post;

        export const postSchema = createSchema<PostCollectionItem>();

        export function seedPost(i: number): PostCollectionItem {
          return createPost({ id: String(i + 1) }, i);
        }

        export function mapToCollectionItem<TBody extends Partial<PostCollectionItem> = Partial<PostCollectionItem>>(
          body: TBody,
          _params?: PathParams,
        ): PostCollectionItem {
          return createPost(body);
          // Customize this function to merge path params into the collection item:
          // return createPost({ ...body, id: params?.id });
        }

        export function mapToQueryCondition(params: PathParams): Condition<PostCollectionItem> {
          return {
            id: (Array.isArray(params.id) ? params.id[0] : params.id),
          };
        }"
      `);
    });

    it('generates config file without path params converter', () => {
      const file: ConfigFileModel = {
        fileName: 'post.ts',
        filePath: 'src/mocks/config/post.ts',
        imports: [],
        schema: {
          dependencies: [],
          name: 'post',
          properties: {
            title: { name: 'title', type: 'string' },
          },
          tsType: 'Post',
          type: 'object',
        },
      };

      const result = generateConfigFile(file, []);

      expect(result).toMatchInlineSnapshot(`
        "

        // The type of the items in the collection. Extend it to store private fields:
        // export type PostCollectionItem = Post & { ownerId: string };
        export type PostCollectionItem = Post;

        export const postSchema = createSchema<PostCollectionItem>();

        export function seedPost(i: number): PostCollectionItem {
          return createPost({}, i);
        }

        export function mapToCollectionItem<TBody extends Partial<PostCollectionItem> = Partial<PostCollectionItem>>(
          body: TBody,
          _params?: PathParams,
        ): PostCollectionItem {
          return createPost(body);
          // Customize this function to merge path params into the collection item:
          // return createPost({ ...body, id: params?.id });
        }"
      `);
    });
  });
});
