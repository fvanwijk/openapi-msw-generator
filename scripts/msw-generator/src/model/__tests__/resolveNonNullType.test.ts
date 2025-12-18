import { describe, expect, it } from 'vitest';

import type { ParsedSchema, SchemaObject } from '../../parser/types';
import { resolveNonNullType } from '../builder';

// Minimal mock schemas map for $ref resolution
describe('resolveNonNullType', () => {
  const schemas = new Map<string, ParsedSchema>([
    [
      'Status',
      {
        name: 'Status',
        schema: { enum: ['active', 'inactive'], type: 'string' },
      },
    ],
  ]);

  describe('with primitive', () => {
    it('resolves non-null primitive type', () => {
      const prop: SchemaObject = { format: 'integer', type: 'number' };
      const result = resolveNonNullType(prop, schemas);
      expect(result).toEqual({ format: 'integer', type: 'number' });
    });
  });

  describe('with type arrays', () => {
    it('resolves non-null primitive type', () => {
      const prop: SchemaObject = { format: 'integer', type: ['null', 'number'] };
      const result = resolveNonNullType(prop, schemas);
      // Format is not preserved in this case
      expect(result).toEqual({ format: undefined, type: 'number' });
    });

    it('resolves with null when array does not contain non-null value', () => {
      const prop: SchemaObject = { format: 'integer', type: ['null'] };
      const result = resolveNonNullType(prop, schemas);
      // Format is not preserved in this case
      expect(result).toEqual({ type: 'null' });
    });
  });

  describe('with oneOf', () => {
    it('resolves non-null type from oneOf with primitive', () => {
      const prop: SchemaObject = { oneOf: [{ type: 'null' }, { type: 'boolean' }] };
      const result = resolveNonNullType(prop, schemas);
      expect(result).toEqual({ format: undefined, type: 'boolean' });
    });

    it('resolves non-null type from oneOf with $ref to enum', () => {
      const prop: SchemaObject = {
        oneOf: [{ type: 'null' }, { $ref: '#/components/schemas/status' }],
      };
      const result = resolveNonNullType(prop, schemas);
      expect(result).toEqual({ ref: 'Status', type: 'enum' });
    });

    it('resolves non-null type from oneOf with $ref to object', () => {
      const schemas2 = new Map<string, ParsedSchema>([
        [
          'User',
          {
            name: 'User',
            schema: { properties: { id: { type: 'string' } }, type: 'object' },
          },
        ],
      ]);
      const prop: SchemaObject = {
        oneOf: [{ type: 'null' }, { $ref: '#/components/schemas/user' }],
      };
      const result = resolveNonNullType(prop, schemas2);
      expect(result).toEqual({ ref: 'User', type: 'object' });
    });

    it('resolves deeply nested $ref the first ref as object', () => {
      // status3 x-> status2 -> status1
      const schemas3 = new Map<string, ParsedSchema>([
        [
          'Status1',
          {
            name: 'Status1',
            schema: { enum: ['foo', 'bar'], type: 'string' },
          },
        ],
        [
          'Status2',
          {
            name: 'Status2',
            schema: { $ref: '#/components/schemas/status1' },
          },
        ],
        [
          'Status3',
          {
            name: 'Status3',
            schema: { $ref: '#/components/schemas/status2' },
          },
        ],
      ]);
      const prop: SchemaObject = {
        oneOf: [{ type: 'null' }, { $ref: '#/components/schemas/status3' }],
      };
      const result = resolveNonNullType(prop, schemas3);
      expect(result).toEqual({ ref: 'Status3', type: 'object' });
      // Status3 is an object referencing Status2, not an enum itself. I need to understand more of the code to know if this is correct or that it actually should recursively resolve to status1 / enum
    });

    it('resolves deeply nested oneOf $ref to enum', () => {
      const prop: SchemaObject = {
        oneOf: [
          { type: 'null' },
          {
            oneOf: [
              { type: 'null' },
              { oneOf: [{ type: 'null' }, { $ref: '#/components/schemas/status' }] },
            ],
          },
        ],
      };
      const result = resolveNonNullType(prop, schemas);
      expect(result).toEqual({ ref: 'Status', type: 'enum' });
    });
  });

  it('returns default type if nothing matches', () => {
    const prop: SchemaObject = {};
    const result = resolveNonNullType(prop, schemas);
    expect(result).toEqual({ format: undefined, type: 'string' });
  });
});
