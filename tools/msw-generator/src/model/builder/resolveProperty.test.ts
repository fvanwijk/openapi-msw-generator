import { describe, expect, it } from 'vitest';

import { resolveProperty } from './resolveProperty';
import type { ParsedSchema, SchemaObject } from '../../parser/types';

describe('resolveProperty', () => {
  const schemas = new Map<string, ParsedSchema>([
    ['RefType', { name: 'RefType', schema: { format: 'uuid', type: 'string' } }],
    ['EnumType', { name: 'EnumType', schema: { enum: ['A', 'B'] } }],
  ]);

  it('should resolve a simple type', () => {
    const prop: SchemaObject = { type: 'string' };
    expect(resolveProperty(prop, 'foo', schemas)).toMatchObject({
      isArray: false,
      name: 'foo',
      type: 'string',
    });
  });

  it('should resolve an array type', () => {
    const prop: SchemaObject = { items: { type: 'number' }, type: 'array' };
    expect(resolveProperty(prop, 'foo', schemas)).toMatchObject({
      isArray: true,
      name: 'foo',
      type: 'number',
    });
  });

  it('should resolve enum', () => {
    const prop: SchemaObject = { enum: ['A', 'B'] };
    expect(resolveProperty(prop, 'foo', schemas)).toMatchObject({
      enum: ['A', 'B'],
      name: 'foo',
      type: 'enum',
    });

    const propWithStringType: SchemaObject = { enum: ['A', 'B'], type: 'string' };
    expect(resolveProperty(propWithStringType, 'foo', schemas)).toMatchObject({
      enum: ['A', 'B'],
      name: 'foo',
      type: 'enum',
    });
  });

  it('should resolve $ref to primitive', () => {
    const prop: SchemaObject = { $ref: '#/components/schemas/RefType' };
    expect(resolveProperty(prop, 'foo', schemas)).toMatchObject({
      format: 'uuid',
      name: 'foo',
      ref: 'RefType',
      type: 'string',
    });
  });

  it('should resolve $ref to enum', () => {
    const prop: SchemaObject = { $ref: '#/components/schemas/EnumType' };
    expect(resolveProperty(prop, 'foo', schemas)).toMatchObject({
      enum: ['A', 'B'],
      name: 'foo',
      ref: 'EnumType',
      type: 'enum',
    });
  });

  it('should resolve type array with null', () => {
    const prop: SchemaObject = { type: ['null', 'number'] as unknown as string };
    expect(resolveProperty(prop, 'foo', schemas)).toMatchObject({
      name: 'foo',
      type: 'number',
    });
  });

  it('should resolve oneOf with null', () => {
    const prop: SchemaObject = { oneOf: [{ type: 'null' }, { type: 'boolean' }] };
    expect(resolveProperty(prop, 'foo', schemas)).toMatchObject({
      name: 'foo',
      type: 'boolean',
    });
  });

  it('should fallback to string', () => {
    const prop: SchemaObject = {};
    expect(resolveProperty(prop, 'foo', schemas)).toMatchObject({
      name: 'foo',
      type: 'string',
    });
  });
});
