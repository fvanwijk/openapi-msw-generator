import path from 'node:path';

import type { ResolvedConfig } from '../../config/types.js';
import type { HandlerFileModel, Import, MainFileModel } from '../types.js';

// MSW uses the first matching handler, so /things/conditions has to come before /things/:id
function compareBySpecificity(a: HandlerFileModel, b: HandlerFileModel): number {
  const metrics = ({ key }: HandlerFileModel['pathGroup']) => {
    const segments = key.split('/').filter(Boolean);
    const staticCount = segments.filter((segment) => !segment.startsWith(':')).length;
    return [segments.length, staticCount, key.length];
  };

  const bMetrics = metrics(b.pathGroup);
  const difference = metrics(a.pathGroup)
    .map((value, i) => bMetrics[i]! - value)
    .find((value) => value !== 0);

  return difference ?? a.pathGroup.key.localeCompare(b.pathGroup.key);
}

export function buildMainFile(
  handlerFiles: HandlerFileModel[],
  config: ResolvedConfig,
): MainFileModel {
  const outputPath = config.outputPath ?? 'src/mocks';
  const imports: Import[] = [];
  const sortedFiles = handlerFiles.toSorted(compareBySpecificity);

  if (config.globalDelay) {
    imports.push({ from: 'msw/http', named: ['http'] });
    imports.push({ from: 'msw/utils/delay', named: ['delay'] });
  }

  for (const file of sortedFiles) {
    imports.push({
      from: `./${file.fileName}`,
      named: [`${file.pathGroup.identifier}Handlers`],
    });
  }

  return {
    delayValue: config.globalDelay,
    fileName: 'handlers.ts',
    filePath: path.posix.join(outputPath, 'generated', 'handlers.ts'),
    handlerFiles: sortedFiles.map((f) => f.pathGroup.identifier),
    hasDelay: !!config.globalDelay,
    imports,
  };
}
