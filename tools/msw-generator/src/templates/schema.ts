import { generateImports } from './helpers.js';
import type { SchemaFileModel } from '../model/types.js';
import { getSchemaVariableName } from '../utils/string-utils.js';

export function generateSchemaExport(schemaName: string): string {
  const schemaVarName = getSchemaVariableName(schemaName);
  const typeName = schemaName; // Already PascalCase from builder

  return `export const ${schemaVarName} = createSchema<${typeName}>();`;
}

export function generateSchemaFile(file: SchemaFileModel): string {
  const imports = generateImports(file.imports);

  const helperFunction = `export function createSchema<T>() {
  return {
    '~standard': {
      types: {} as { input: T; output: T },
      validate: (value: unknown) => {
        if (typeof value !== 'object' || value === null) {
          return { issues: [{ message: 'Expected an object' }] };
        }
        return { value: value as T };
      },
      vendor: 'msw-generator',
      version: 1,
    },
  } as const;
}`;

  // Generate schema exports
  const schemas = file.schemas.map((name) => generateSchemaExport(name)).join('\n');

  const header = `/**
 * Generated Standard Schema V1 definitions for @msw/data collections
 * These schemas define the structure and validation of mock data entities
 */`;

  return [header, imports, helperFunction, schemas].join('\n\n');
}
