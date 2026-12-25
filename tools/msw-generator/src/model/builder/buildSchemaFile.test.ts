import { describe, expect, it } from 'vitest';

import { buildSchemaFile } from './buildSchemaFile';
import type { ResolvedConfig } from '../../config/types';

describe('buildSchemaFile', () => {
  it('uses outputPath for schema file location', () => {
    const file = buildSchemaFile({ outputPath: 'test/mocks' } as ResolvedConfig);

    expect(file.filePath).toBe('test/mocks/generated/schemas.ts');
  });
});
