import { describe, expect, it } from 'vitest';

import { generateSchemaExport, generateSchemaFile } from './schema';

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
    it('generates the createSchema helper', () => {
      expect(generateSchemaFile()).toMatchSnapshot();
    });
  });
});
