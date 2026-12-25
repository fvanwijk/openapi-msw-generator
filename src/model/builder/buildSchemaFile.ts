import path from 'node:path';

import type { ResolvedConfig } from '../../config/types.js';
import type { SchemaFileModel } from '../types.js';

export function buildSchemaFile(config: ResolvedConfig): SchemaFileModel {
  const outputPath = config.outputPath ?? 'src/mocks';

  return {
    fileName: 'schemas.ts',
    filePath: path.posix.join(outputPath, 'generated', 'schemas.ts'),
  };
}
