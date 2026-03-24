import type { ResolvedConfig } from '../../config/types.js';
import type { HandlerFileModel, Import, MainFileModel } from '../types.js';

export function buildMainFile(
  handlerFiles: HandlerFileModel[],
  config: ResolvedConfig,
): MainFileModel {
  const imports: Import[] = [];

  if (config.globalDelay) {
    imports.push({ from: 'msw', named: ['delay', 'http'] });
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
    filePath: 'src/mocks/generated/handlers.ts',
    handlerFiles: handlerFiles.map((f) => f.pathGroup.identifier),
    hasDelay: !!config.globalDelay,
    imports,
  };
}
