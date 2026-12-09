import path from 'node:path';

import type { ResolvedConfig } from '../../config/types.js';
import {
  getFactoryFunctionName,
  getSchemaVariableName,
  toPascalCase,
} from '../../utils/string-utils.js';
import type { HandlerFileModel, Import, PathGroupModel, SchemaModel } from '../types.js';

export function buildHandlerFiles(
  pathGroups: PathGroupModel[],
  schemas: Map<string, SchemaModel>,
  config: ResolvedConfig,
): HandlerFileModel[] {
  const outputPath = config.outputPath ?? 'src/mocks';

  const handlerFiles = pathGroups.map((group) => {
    const filePath = path.posix.join(outputPath, 'generated', group.fileName);
    const imports: Import[] = [];

    const typeImports = new Set<string>();
    for (const handler of group.handlers) {
      if (handler.responseSchema) typeImports.add(toPascalCase(handler.responseSchema));
      if (handler.requestSchema) typeImports.add(toPascalCase(handler.requestSchema));
    }
    if (typeImports.size > 0) {
      const fromDir = path.dirname(filePath);
      const relativePath = path.relative(fromDir, config.tsTypesPath);
      imports.push({
        from: relativePath,
        isType: true,
        named: Array.from(typeImports).sort(),
      });
    }

    imports.push({ from: 'msw/http', named: ['HttpResponse', 'http'] });

    if (group.primarySchema) {
      imports.push({ from: '@msw/data', named: ['Collection'] });
      imports.push({
        from: './schemas.ts',
        named: [getSchemaVariableName(group.primarySchema)],
      });

      const configImports = [];
      if (group.needsMapToCollectionItem) {
        configImports.push('mapToCollectionItem');
      }
      if (group.needsMapToQueryCondition) {
        configImports.push('mapToQueryCondition');
      }
      if (configImports.length) {
        imports.push({
          from: `../config/${group.identifier}.ts`,
          named: configImports,
        });
      }

      const schema = schemas.get(group.primarySchema);
      if (schema?.type === 'object') {
        imports.push({
          from: '../config/factories.ts',
          named: [getFactoryFunctionName(group.primarySchema)],
        });
      }
    }

    return {
      collectionSchema: group.primarySchema,
      collectionSchemaModel: group.primarySchema ? schemas.get(group.primarySchema) : undefined,
      fileName: group.fileName,
      filePath,
      handlers: group.handlers,
      imports,
      pathGroup: group,
    };
  });

  return handlerFiles;
}
