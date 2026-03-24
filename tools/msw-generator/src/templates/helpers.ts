import type { Import } from '../model/types.js';
import { toPascalCase } from '../utils/string-utils.js';

/**
 * Indents code by the specified number of spaces.
 */
export function indent(code: string, spaces: number): string {
  const indentation = ' '.repeat(spaces);
  return code
    .split('\n')
    .map((line) => (line ? indentation + line : line))
    .join('\n');
}

/**
 * Joins lines with proper newlines.
 */
export function joinLines(...lines: (string | undefined | false)[]): string {
  return lines.filter((line): line is string => !!line).join('\n');
}

/**
 * Generates import statements from Import objects.
 */
export function generateImports(imports: Import[]): string {
  return imports
    .map((imp) => {
      if (imp.default) {
        return `import ${imp.default} from '${imp.from}';`;
      }
      if (imp.named && imp.named.length > 0) {
        const names = imp.named.join(', ');
        const importType = imp.isType ? 'import type' : 'import';
        return `${importType} { ${names} } from '${imp.from}';`;
      }
      return `import '${imp.from}';`;
    })
    .join('\n');
}

/**
 * Formats a property value for code generation.
 */
export function formatPropertyValue(
  name: string,
  type: string,
  format?: string,
  options?: {
    enum?: string[];
    index?: number;
    indexParam?: string;
    ref?: string;
  },
): string {
  const index = options?.index;
  const indexSuffix = index !== undefined ? ` ${index}` : '';
  const indexParam = options?.indexParam || '_i';

  switch (type) {
    case 'string':
      if (format === 'date-time' || format === 'date') {
        return `new Date().toISOString()`;
      }
      if (format === 'binary') {
        return `new Blob()`;
      }
      return `'${name}${indexSuffix}'`;

    case 'number':
    case 'integer':
      return index !== undefined ? String(index) : '0';

    case 'boolean':
      return 'false';

    case 'null':
      return 'null';

    case 'enum':
      if (options?.enum?.length) {
        const firstValue = options.enum[0];
        return typeof firstValue === 'string' ? `'${firstValue}'` : String(firstValue);
      }
      return `'${name}${indexSuffix}'`;

    case 'ref':
      if (options?.ref) {
        const factoryName = `create${toPascalCase(options.ref)}`;
        return `${factoryName}({}, ${indexParam})`;
      }
      return '{}';

    case 'array':
      return '[]';

    case 'object':
      return '{}';

    default:
      return `'${name}${indexSuffix}'`;
  }
}

/**
 * Generates a type parameter list for generics.
 */
export function generateTypeParams(
  pathParams: Array<{ name: string; type: string }>,
  requestBody?: string,
  responseBody?: string,
): string {
  const parts: string[] = [];

  // Path params
  if (pathParams.length > 0) {
    const params = pathParams.map((p) => `${p.name}: string`).join('; ');
    parts.push(`{ ${params} }`);
  } else {
    parts.push('never');
  }

  // Request body
  parts.push(requestBody || 'never');

  // Response body
  parts.push(responseBody || 'never');

  return `<${parts.join(', ')}>`;
}

/**
 * Escapes a string for use in template literals.
 */
export function escapeTemplateString(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$/g, '\\$');
}

/**
 * Generates a JSDoc comment.
 */
export function generateJSDoc(
  description: string,
  params?: Array<{ name: string; description: string }>,
): string {
  const lines = ['/**', ` * ${description}`];

  if (params && params.length > 0) {
    lines.push(' *');
    for (const param of params) {
      lines.push(` * @param ${param.name} ${param.description}`);
    }
  }

  lines.push(' */');
  return lines.join('\n');
}
