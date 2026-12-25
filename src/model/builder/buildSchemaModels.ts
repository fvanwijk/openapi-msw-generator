import { resolveProperty } from './resolveProperty.js';
import type { SchemaAnalysis } from '../../parser/schema-analyzer.js';
import type { ParsedSchema, SchemaObject } from '../../parser/types.js';
import { toPascalCase } from '../../utils/string-utils.js';
import type { PropertyModel, SchemaModel } from '../types.js';

export function buildSchemaModels(
  schemas: Map<string, ParsedSchema>,
  analysis: SchemaAnalysis,
): Map<string, SchemaModel> {
  const models = new Map<string, SchemaModel>();

  for (const [name, parsed] of schemas) {
    if (!analysis.usedSchemas.has(name)) continue;

    const dep = analysis.dependencies.get(name)!;
    const schema = parsed.schema;
    const isTypeArray = Array.isArray(schema.type);
    const type = Array.isArray(schema.type) ? schema.type.find((t) => t !== 'null') : schema.type;
    const properties: Record<string, PropertyModel> = {};
    if (schema.properties) {
      for (const [propName, propSchema] of Object.entries(schema.properties)) {
        properties[propName] = resolveProperty(propSchema as SchemaObject, propName, schemas);
      }
    }

    models.set(name, {
      dependencies: Array.from(dep.dependencies),
      enumValues: schema.enum,
      format: schema.format,
      name,
      nullable: isTypeArray ? schema.type?.includes('null') : schema.nullable,
      properties: Object.keys(properties).length > 0 ? properties : undefined,
      tsType: toPascalCase(name),
      type,
    });
  }

  return models;
}
