import path from 'node:path';

import type { ResolvedConfig } from '../../config/types.js';
import { toPascalCase } from '../../utils/string-utils.js';
import type { Import, PathGroupModel, SchemaFileModel } from '../types.js';

export function buildSchemaFile(
  pathGroups: PathGroupModel[],
  config: ResolvedConfig,
): SchemaFileModel {
  const outputPath = config.outputPath ?? 'src/mocks';
  const schemaNames = new Set<string>();

  for (const group of pathGroups) {
    if (group.primarySchema) {
      schemaNames.add(toPascalCase(group.primarySchema));
    }
  }

  const filePath = path.posix.join(outputPath, 'generated', 'schemas.ts');
  const imports: Import[] = [];

  if (schemaNames.size > 0) {
    const fromDir = path.dirname(filePath);
    const relativePath = path.relative(fromDir, config.tsTypesPath);
    imports.push({
      from: relativePath,
      isType: true,
      named: Array.from(schemaNames).sort(),
    });
  }

  return {
    fileName: 'schemas.ts',
    filePath,
    imports,
    schemas: Array.from(schemaNames).sort(),
  };
}
