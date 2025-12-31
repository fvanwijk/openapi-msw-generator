import path from 'node:path';

import type { ResolvedConfig } from '../../config/types.js';
import type { SchemaAnalysis } from '../../parser/schema-analyzer.js';
import type { FactoriesFileModel, Import, SchemaModel } from '../types.js';

export function buildFactoriesFile(
  schemas: Map<string, SchemaModel>,
  analysis: SchemaAnalysis,
  config: ResolvedConfig,
): FactoriesFileModel | undefined {
  if (analysis.usedSchemas.size > 0) {
    const sharedSchemaModels = Array.from(analysis.usedSchemas)
      .map((name) => {
        const schema = schemas.get(name);
        return schema?.type === 'object' ? schema : undefined;
      })
      .filter((s) => !!s);

    const sharedImports: Import[] = [];
    const fromDir = path.dirname('src/mocks/config/factories.ts');
    const relativePath = path.relative(fromDir, config.tsTypesPath);

    const sharedTypes = sharedSchemaModels.map((s) => s.tsType).sort();
    if (sharedTypes.length > 0) {
      sharedImports.push({
        from: relativePath,
        isType: true,
        named: sharedTypes,
      });
    }

    return {
      fileName: 'factories.ts',
      filePath: 'src/mocks/config/factories.ts',
      imports: sharedImports,
      schemas: sharedSchemaModels,
    };
  }
}
