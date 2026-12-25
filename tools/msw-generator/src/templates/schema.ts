import { getCollectionItemTypeName, getSchemaVariableName } from '../utils/string-utils.js';

export function generateSchemaExport(schemaName: string): string {
  const schemaVarName = getSchemaVariableName(schemaName);
  const typeName = getCollectionItemTypeName(schemaName);

  return `export const ${schemaVarName} = createSchema<${typeName}>();`;
}

export function generateSchemaFile(): string {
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

  const header = `/**
 * Generated helper to create Standard Schema V1 definitions for @msw/data collections
 * The schemas themselves are in the editable files in ../config
 */`;

  return [header, helperFunction].join('\n\n');
}
