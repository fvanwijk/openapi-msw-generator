import { describe, expect, it } from 'vitest';

import {
  formatPropertyValue,
  generateImports,
  generateJSDoc,
  generateTypeParams,
  indent,
  joinLines,
} from './helpers';

describe('templates/helpers', () => {
  describe('indent', () => {
    it('indents single line code', () => {
      expect(indent('const x = 1;', 2)).toBe('  const x = 1;');
    });

    it('indents multi-line code', () => {
      const code = 'const x = 1;\nconst y = 2;';
      expect(indent(code, 4)).toBe('    const x = 1;\n    const y = 2;');
    });

    it('preserves empty lines', () => {
      const code = 'const x = 1;\n\nconst y = 2;';
      expect(indent(code, 2)).toBe('  const x = 1;\n\n  const y = 2;');
    });
  });

  describe('joinLines', () => {
    it('joins lines with newlines', () => {
      expect(joinLines('line1', 'line2', 'line3')).toBe('line1\nline2\nline3');
    });

    it('filters out undefined and false values', () => {
      expect(joinLines('line1', undefined, 'line2', false, 'line3')).toBe('line1\nline2\nline3');
    });

    it('handles empty array', () => {
      expect(joinLines()).toBe('');
    });
  });

  describe('generateImports', () => {
    it('generates default import', () => {
      expect(generateImports([{ default: 'React', from: 'react' }])).toBe(
        "import React from 'react';",
      );
    });

    it('generates named imports', () => {
      expect(generateImports([{ from: 'msw', named: ['http', 'HttpResponse'] }])).toBe(
        "import { http, HttpResponse } from 'msw';",
      );
    });

    it('generates multiple imports', () => {
      const imports = [
        { from: 'msw', named: ['http'] },
        { from: './types.js', named: ['type', 'Post'] },
      ];
      expect(generateImports(imports)).toBe(
        "import { http } from 'msw';\nimport { type, Post } from './types.js';",
      );
    });

    it('handles empty named array', () => {
      expect(generateImports([{ from: 'msw', named: [] }])).toBe("import 'msw';");
    });
  });

  describe('formatPropertyValue', () => {
    it('formats string properties', () => {
      expect(formatPropertyValue('title', 'string')).toBe("'title'");
      expect(formatPropertyValue('title', 'string', undefined, { index: 1 })).toBe("'title 1'");
    });

    it('formats date-time properties', () => {
      expect(formatPropertyValue('createdAt', 'string', 'date-time')).toBe(
        'new Date().toISOString()',
      );
    });

    it('formats number properties', () => {
      expect(formatPropertyValue('count', 'number')).toBe('0');
      expect(formatPropertyValue('count', 'number', undefined, { index: 5 })).toBe('5');
    });

    it('formats boolean properties', () => {
      expect(formatPropertyValue('active', 'boolean')).toBe('false');
    });

    it('formats binary properties', () => {
      expect(formatPropertyValue('file', 'string', 'binary')).toBe('new Blob()');
    });

    it('formats enum properties', () => {
      expect(
        formatPropertyValue('status', 'enum', undefined, { enum: ['draft', 'published'] }),
      ).toBe("'draft'");
      expect(formatPropertyValue('code', 'enum', undefined, { enum: ['404', '200'] })).toBe(
        "'404'",
      );

      // Fallback to name if enum values are not provided
      expect(formatPropertyValue('code', 'enum', undefined, { index: 3 })).toBe("'code 3'");
    });

    it('formats $ref properties', () => {
      expect(formatPropertyValue('comment', 'ref', undefined, { ref: 'Comment' })).toBe(
        'createComment({}, _i)',
      );
      expect(
        formatPropertyValue('comment', 'ref', undefined, { indexParam: 'i', ref: 'Comment' }),
      ).toBe('createComment({}, i)');
      // For type ref without ref, fallback to object
      expect(formatPropertyValue('status', 'ref')).toBe('{}');
    });

    it('formats object properties', () => {
      expect(formatPropertyValue('tags', 'object')).toBe('{}');
    });

    it('formats array properties', () => {
      expect(formatPropertyValue('tags', 'array')).toBe('[]');
    });
  });

  describe('generateTypeParams', () => {
    it('generates type params with path params', () => {
      const result = generateTypeParams([{ name: 'id', type: 'string' }], 'CreatePost', 'Post');
      expect(result).toBe('<{ id: string }, CreatePost, Post>');
    });

    it('generates type params without path params', () => {
      const result = generateTypeParams([], 'CreatePost', 'Post');
      expect(result).toBe('<never, CreatePost, Post>');
    });

    it('uses never for missing request/response bodies', () => {
      const result = generateTypeParams([]);
      expect(result).toBe('<never, never, never>');
    });

    it('handles multiple path params', () => {
      const result = generateTypeParams(
        [
          { name: 'id', type: 'string' },
          { name: 'commentId', type: 'string' },
        ],
        undefined,
        'Comment',
      );
      expect(result).toBe('<{ id: string; commentId: string }, never, Comment>');
    });
  });

  describe('generateJSDoc', () => {
    it('generates simple JSDoc', () => {
      const result = generateJSDoc('Creates a new post');
      expect(result).toBe('/**\n * Creates a new post\n */');
    });

    it('generates JSDoc with params', () => {
      const result = generateJSDoc('Creates a new post', [
        { description: 'Partial post data', name: 'overrides' },
        { description: 'Index for unique values', name: 'index' },
      ]);
      expect(result).toContain('@param overrides Partial post data');
      expect(result).toContain('@param index Index for unique values');
    });
  });
});
