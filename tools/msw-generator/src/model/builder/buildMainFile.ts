import path from 'node:path';

import type { ResolvedConfig } from '../../config/types.js';
import type { HandlerFileModel, Import, MainFileModel } from '../types.js';

export function buildMainFile(
  handlerFiles: HandlerFileModel[],
  config: ResolvedConfig,
): MainFileModel {
  const outputPath = config.outputPath ?? 'src/mocks';
  const imports: Import[] = [];

  if (config.globalDelay) {
    imports.push({ from: 'msw/http', named: ['http'] });
    imports.push({ from: 'msw/utils/delay', named: ['delay'] });
  }

  for (const file of handlerFiles) {
    imports.push({
      from: `./${file.fileName}`,
      named: [`${file.pathGroup.identifier}Handlers`],
    });
  }

  return {
    delayValue: config.globalDelay,
    fileName: 'handlers.ts',
    filePath: path.posix.join(outputPath, 'generated', 'handlers.ts'),
    handlerFiles: handlerFiles.map((f) => f.pathGroup.identifier),
    hasDelay: !!config.globalDelay,
    imports,
  };
}
