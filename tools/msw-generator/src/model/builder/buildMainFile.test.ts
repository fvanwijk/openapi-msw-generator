import { describe, expect, it } from 'vitest';

import type { ResolvedConfig } from '../../config/types';
import type { HandlerFileModel, PathGroupModel } from '../types';
import { buildMainFile } from './buildMainFile';

describe('buildMainFile', () => {
  it('should build main file model with imports', () => {
    const handlerFiles: HandlerFileModel[] = [
      {
        fileName: 'pets.ts',
        filePath: 'src/mocks/generated/pets.ts',
        handlers: [],
        imports: [],
        pathGroup: {
          identifier: 'pets',
        } as PathGroupModel,
      },
    ];
    const config = {
      globalDelay: 100,
    } as ResolvedConfig;

    const file = buildMainFile(handlerFiles, config);
    expect(file).toHaveProperty('filePath');
    expect(file).toHaveProperty('imports');
    expect(file.imports.some((imp) => imp.from === 'msw')).toBe(true);
  });
});
