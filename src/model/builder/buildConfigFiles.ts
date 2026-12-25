import path from 'node:path';

import type { ResolvedConfig } from '../../config/types.js';
import {
  getConfigFileName,
  getFactoryFunctionName,
  getImportPath,
} from '../../utils/string-utils.js';
import type { ConfigFileModel, Import, PathGroupModel, SchemaModel } from '../types.js';

export function buildConfigFiles(
  schemas: Map<string, SchemaModel>,
  config: ResolvedConfig,
  pathGroupModels: PathGroupModel[],
): ConfigFileModel[] {
  const outputPath = config.outputPath ?? 'src/mocks';
  const files: ConfigFileModel[] = [];
  for (const pathGroup of pathGroupModels) {
    if (!pathGroup.primarySchema) continue;

    const schema = schemas.get(pathGroup.primarySchema);
    if (!schema) continue;

    const fileName = getConfigFileName(pathGroup.identifier);
    const filePath = path.posix.join(outputPath, 'config', fileName);
    const imports: Import[] = [];

    const fromDir = path.dirname(filePath);
    const relativePath = getImportPath(fromDir, config.tsTypesPath);

    const requestSchemasSet = new Set<SchemaModel>();
    for (const handler of pathGroup.handlers) {
      if (handler.requestSchema) {
        const reqSchema = schemas.get(handler.requestSchema);
        if (reqSchema) {
          requestSchemasSet.add(reqSchema);
        }
      }
    }
    const requestSchemas = Array.from(requestSchemasSet);

    const typeNames = new Set<string>(requestSchemas.map((s) => s.tsType));
    typeNames.add(schema.tsType);

    imports.push({
      from: relativePath,
      isType: true,
      named: Array.from(typeNames).toSorted(),
    });

    imports.push({
      from: 'msw',
      isType: true,
      named: ['PathParams'],
    });

    if (pathGroup.pathParams.length > 0) {
      imports.push({
        from: '@msw/data',
        isType: true,
        named: ['Condition'],
      });
    }

    if (schema.type === 'object') {
      imports.push({
        from: './factories.ts',
        named: [getFactoryFunctionName(schema.name)],
      });
    }

    imports.push({ from: '../generated/schemas.ts', named: ['createSchema'] });

    files.push({
      fileName,
      filePath,
      imports,
      requestSchemas,
      schema,
    });
  }

  return files;
}
