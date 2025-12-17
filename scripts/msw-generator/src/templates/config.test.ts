import { describe, expect, it } from 'vitest';

import { generateConfigFile, generateConverter, generateFactory, generateMapper } from './config';
import type { ConfigFileModel, SchemaModel } from '../model/types.js';

describe('templates/config', () => {
  describe('generateFactory', () => {
    it('generates factory for object type', () => {
      const schema: SchemaModel = {
        category: 'request',
        dependencies: [],
        name: 'post',
        needsConfig: true,
        properties: {
          count: { name: 'count', required: false, type: 'number' },
          id: { name: 'id', required: false, type: 'string' },
          title: { name: 'title', required: true, type: 'string' },
        },
        tsType: 'Post',
        type: 'object',
        usageCount: 1,
      };

      const result = generateFactory(schema);

      expect(result).toMatchSnapshot();
    });

    it('generates factory for primitive type', () => {
      const schema: SchemaModel = {
        category: 'shared',
        dependencies: [],
        name: 'name',
        needsConfig: false,
        tsType: 'Name',
        type: 'primitive',
        usageCount: 1,
      };

      const result = generateFactory(schema);

      expect(result).toMatchSnapshot();
    });

    it('generates factory for enum type', () => {
      const schema: SchemaModel = {
        category: 'shared',
        dependencies: [],
        enumValues: ['draft', 'published', 'archived'],
        name: 'status',
        needsConfig: false,
        tsType: 'Status',
        type: 'enum',
        usageCount: 1,
      };

      const result = generateFactory(schema);

      expect(result).toMatchSnapshot();
    });

    it('generates factory for array type', () => {
      const schema: SchemaModel = {
        category: 'shared',
        dependencies: [],
        name: 'tags',
        needsConfig: false,
        tsType: 'Tags',
        type: 'array',
        usageCount: 1,
      };

      const result = generateFactory(schema);

      expect(result).toMatchSnapshot();
    });

    it('generates factory for binary type', () => {
      const schema: SchemaModel = {
        category: 'shared',
        dependencies: [],
        name: 'file',
        needsConfig: false,
        tsType: 'File',
        type: 'binary',
        usageCount: 1,
      };

      const result = generateFactory(schema);

      expect(result).toMatchSnapshot();
    });
  });

  describe('generateMapper', () => {
    it('generates mapToCollectionItem function', () => {
      const schema: SchemaModel = {
        category: 'request',
        dependencies: [],
        name: 'post',
        needsConfig: true,
        tsType: 'Post',
        type: 'object',
        usageCount: 1,
      };

      const result = generateMapper(schema);

      expect(result).toMatchSnapshot();
    });
  });

  describe('generateConverter', () => {
    it('generates mapToQueryCondition for string param', () => {
      const schema: SchemaModel = {
        category: 'request',
        dependencies: [],
        name: 'post',
        needsConfig: true,
        properties: {
          id: { name: 'id', required: true, type: 'string' },
          title: { name: 'title', required: true, type: 'string' },
        },
        tsType: 'Post',
        type: 'object',
        usageCount: 1,
      };

      const result = generateConverter(schema, [{ name: 'id', type: 'string' }]);

      expect(result).toMatchSnapshot();
    });

    it('generates mapToQueryCondition for number param', () => {
      const schema: SchemaModel = {
        category: 'request',
        dependencies: [],
        name: 'post',
        needsConfig: true,
        properties: {
          count: { name: 'count', required: false, type: 'number' },
        },
        tsType: 'Post',
        type: 'object',
        usageCount: 1,
      };

      const result = generateConverter(schema, [{ name: 'count', type: 'number' }]);

      expect(result).toMatchSnapshot();
    });

    it('generates mapToQueryCondition for multiple params', () => {
      const schema: SchemaModel = {
        category: 'request',
        dependencies: [],
        name: 'comment',
        needsConfig: true,
        properties: {
          commentId: { name: 'commentId', required: true, type: 'number' },
          postId: { name: 'postId', required: true, type: 'string' },
          text: { name: 'text', required: true, type: 'string' },
        },
        tsType: 'Comment',
        type: 'object',
        usageCount: 1,
      };

      const result = generateConverter(schema, [
        { name: 'postId', type: 'string' },
        { name: 'commentId', type: 'integer' },
      ]);

      expect(result).toMatchSnapshot();
    });

    it('returns empty string for no params', () => {
      const schema: SchemaModel = {
        category: 'request',
        dependencies: [],
        name: 'post',
        needsConfig: true,
        tsType: 'Post',
        type: 'object',
        usageCount: 1,
      };

      const result = generateConverter(schema, []);

      expect(result).toBe('');
    });

    it('returns empty object when params do not match schema properties', () => {
      const schema: SchemaModel = {
        category: 'request',
        dependencies: [],
        name: 'post',
        needsConfig: true,
        properties: {
          body: { name: 'body', required: false, type: 'string' },
          title: { name: 'title', required: true, type: 'string' },
        },
        tsType: 'Post',
        type: 'object',
        usageCount: 1,
      };

      const result = generateConverter(schema, [{ name: 'userId', type: 'string' }]);

      expect(result).toContain('return {};');
      expect(result).toContain('_params: PathParams');
      expect(result).toContain('mapToQueryCondition');
    });

    it('only maps params that exist in schema properties', () => {
      const schema: SchemaModel = {
        category: 'request',
        dependencies: [],
        name: 'comment',
        needsConfig: true,
        properties: {
          postId: { name: 'postId', required: true, type: 'string' },
          text: { name: 'text', required: true, type: 'string' },
        },
        tsType: 'Comment',
        type: 'object',
        usageCount: 1,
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
        inlineDependencies: [],
        schema: {
          category: 'request',
          dependencies: [],
          name: 'post',
          needsConfig: true,
          properties: {
            id: { name: 'id', required: false, type: 'string' },
            title: { name: 'title', required: true, type: 'string' },
          },
          tsType: 'Post',
          type: 'object',
          usageCount: 1,
        },
      };

      const pathParams = [{ name: 'id', type: 'string' }];
      const result = generateConfigFile(file, pathParams);

      expect(result).toMatchSnapshot();
    });

    it('generates config file with inline dependencies', () => {
      const file: ConfigFileModel = {
        fileName: 'post.ts',
        filePath: 'src/mocks/config/post.ts',
        imports: [
          {
            from: '../../generated/placeholderApi.ts',
            isType: true,
            named: ['Post', 'Tag'],
          },
        ],
        inlineDependencies: [
          {
            category: 'shared',
            dependencies: [],
            enumValues: ['draft', 'published'],
            name: 'tag',
            needsConfig: false,
            tsType: 'Tag',
            type: 'enum',
            usageCount: 1,
          },
        ],
        schema: {
          category: 'request',
          dependencies: ['tag'],
          name: 'post',
          needsConfig: true,
          properties: {
            id: { name: 'id', required: false, type: 'string' },
          },
          tsType: 'Post',
          type: 'object',
          usageCount: 2,
        },
      };

      const result = generateConfigFile(file, []);

      expect(result).toMatchSnapshot();
    });

    it('generates config file without path params converter', () => {
      const file: ConfigFileModel = {
        fileName: 'post.ts',
        filePath: 'src/mocks/config/post.ts',
        imports: [],
        inlineDependencies: [],
        schema: {
          category: 'request',
          dependencies: [],
          name: 'post',
          needsConfig: true,
          properties: {
            title: { name: 'title', required: true, type: 'string' },
          },
          tsType: 'Post',
          type: 'object',
          usageCount: 1,
        },
      };

      const result = generateConfigFile(file, []);

      expect(result).toMatchSnapshot();
    });
  });
});
