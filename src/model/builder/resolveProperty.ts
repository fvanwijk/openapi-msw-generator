import { extractRefName } from '../../parser/schema-analyzer.js';
import type { ParsedSchema, SchemaObject } from '../../parser/types.js';
import type { PropertyModel } from '../types.js';

/**
 * Recursively resolve the non-null type from a property schema.
 * Handles cases like:
 * - { type: ["null", "number"] }
 * - { oneOf: [{ type: "null" }, { type: "boolean" }] }
 * - { oneOf: [{ type: "null" }, { $ref: "..." }] }
 */
export const resolveProperty = (
  prop: SchemaObject,
  propName: string,
  schemas: Map<string, ParsedSchema>,
  isArray = false,
): PropertyModel => {
  const defaultPropModel = {
    format: prop.format,
    name: propName,
    required: prop.required?.includes(propName) || false,
  };

  // Unwrap arrays
  if (prop.type === 'array' && prop.items) {
    return resolveProperty(prop.items, propName, schemas, true);
  }

  // Enum wins from type
  if (prop.enum) {
    return { ...defaultPropModel, enum: prop.enum, isArray, type: 'enum' };
  }

  // Singular type is resolved, return the final value
  if (prop.type && !Array.isArray(prop.type)) {
    return { ...defaultPropModel, isArray, type: prop.type };
  }

  if (prop.$ref) {
    const refName = extractRefName(prop.$ref);
    const referencedSchema = refName ? schemas.get(refName)?.schema : undefined;

    if (referencedSchema?.enum) {
      return {
        ...defaultPropModel,
        enum: referencedSchema.enum,
        isArray,
        ref: refName,
        type: 'enum',
      };
    }

    const referencedType = Array.isArray(referencedSchema?.type)
      ? referencedSchema.type.find((t) => t !== 'null')
      : referencedSchema?.type;

    if (referencedType && referencedType !== 'object') {
      return {
        ...defaultPropModel,
        enum: referencedSchema?.enum,
        format: referencedSchema?.format,
        isArray,
        ref: refName,
        type: referencedType,
      };
    }

    return {
      ...defaultPropModel,
      isArray,
      ref: refName,
      type: 'ref',
    };
  }

  if (Array.isArray(prop.type)) {
    const nonNullType = prop.type.find((t) => t !== 'null');
    return resolveProperty({ ...prop, type: nonNullType || 'null' }, propName, schemas, isArray);
  }

  if (prop.oneOf) {
    const nonNullType = prop.oneOf.find((t) => (t as SchemaObject).type !== 'null');
    return resolveProperty(
      { ...prop, ...(nonNullType ?? { type: 'null' }) },
      propName,
      schemas,
      isArray,
    );
  }

  return { ...defaultPropModel, isArray, type: 'string' };
};
