import { describe, expect, it } from 'vitest';

import { generateSchemaExport, generateSchemaFile } from './schema';
import type { SchemaFileModel } from '../model/types.js';

describe('templates/schema', () => {
  describe('generateSchemaExport', () => {
    it('generates schema export for PascalCase name', () => {
      const result = generateSchemaExport('Post');

      expect(result).toMatchSnapshot();
    });

    it('generates schema export for Comment', () => {
      const result = generateSchemaExport('Comment');

      expect(result).toMatchSnapshot();
    });

    it('generates schema export for multi-word type', () => {
      const result = generateSchemaExport('UserProfile');

      expect(result).toMatchSnapshot();
    });
  });

  describe('generateSchemaFile', () => {
    it('generates complete schema file with single schema', () => {
      const file: SchemaFileModel = {
        fileName: 'schemas.ts',
        filePath: 'src/mocks/generated/schemas.ts',
        imports: [
          {
            from: '../../generated/placeholderApi.ts',
            isType: true,
            named: ['Post'],
          },
        ],
        schemas: ['Post'],
      };

      const result = generateSchemaFile(file);

      expect(result).toMatchSnapshot();
    });

    it('generates schema file with multiple schemas', () => {
      const file: SchemaFileModel = {
        fileName: 'schemas.ts',
        filePath: 'src/mocks/generated/schemas.ts',
        imports: [
          {
            from: '../../generated/placeholderApi.ts',
            isType: true,
            named: ['Comment', 'Post', 'User'],
          },
        ],
        schemas: ['Post', 'Comment', 'User'],
      };

      const result = generateSchemaFile(file);

      expect(result).toMatchSnapshot();
    });

    it('generates schema file with no schemas', () => {
      const file: SchemaFileModel = {
        fileName: 'schemas.ts',
        filePath: 'src/mocks/generated/schemas.ts',
        imports: [],
        schemas: [],
      };

      const result = generateSchemaFile(file);

      expect(result).toMatchSnapshot();
    });
  });
});
