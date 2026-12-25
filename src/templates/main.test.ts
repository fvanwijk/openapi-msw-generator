import { describe, expect, it } from 'vitest';

import { generateMainFile } from './main';
import type { MainFileModel } from '../model/types.js';

describe('templates/main', () => {
  describe('generateMainFile', () => {
    it('generates main handler file with delay', () => {
      const file: MainFileModel = {
        delayValue: true,
        fileName: 'handlers.ts',
        filePath: 'src/mocks/generated/handlers.ts',
        handlerFiles: ['posts', 'comments'],
        hasDelay: true,
        imports: [
          { from: 'msw/http', named: ['http'] },
          { from: 'msw/utils/delay', named: ['delay'] },
          { from: './posts.ts', named: ['postsHandlers'] },
          { from: './comments.ts', named: ['commentsHandlers'] },
        ],
      };

      const result = generateMainFile(file);

      expect(result).toMatchSnapshot();
    });

    it('generates main handler file with custom delay value', () => {
      const file: MainFileModel = {
        delayValue: 1000,
        fileName: 'handlers.ts',
        filePath: 'src/mocks/generated/handlers.ts',
        handlerFiles: ['posts'],
        hasDelay: true,
        imports: [
          { from: 'msw/http', named: ['http'] },
          { from: 'msw/utils/delay', named: ['delay'] },
          { from: './posts.ts', named: ['postsHandlers'] },
        ],
      };

      const result = generateMainFile(file);

      expect(result).toMatchSnapshot();
    });

    it('generates main handler file without delay', () => {
      const file: MainFileModel = {
        delayValue: false,
        fileName: 'handlers.ts',
        filePath: 'src/mocks/generated/handlers.ts',
        handlerFiles: ['posts', 'comments'],
        hasDelay: false,
        imports: [
          { from: './posts.ts', named: ['postsHandlers'] },
          { from: './comments.ts', named: ['commentsHandlers'] },
        ],
      };

      const result = generateMainFile(file);

      expect(result).toMatchSnapshot();
    });

    it('generates main handler file with single handler file', () => {
      const file: MainFileModel = {
        delayValue: false,
        fileName: 'handlers.ts',
        filePath: 'src/mocks/generated/handlers.ts',
        handlerFiles: ['posts'],
        hasDelay: false,
        imports: [{ from: './posts.ts', named: ['postsHandlers'] }],
      };

      const result = generateMainFile(file);

      expect(result).toMatchSnapshot();
    });

    it('handles empty handler files', () => {
      const file: MainFileModel = {
        delayValue: false,
        fileName: 'handlers.ts',
        filePath: 'src/mocks/generated/handlers.ts',
        handlerFiles: [],
        hasDelay: false,
        imports: [],
      };

      const result = generateMainFile(file);

      expect(result).toMatchSnapshot();
    });

    it('generates main handler file with multiple handler files', () => {
      const file: MainFileModel = {
        delayValue: false,
        fileName: 'handlers.ts',
        filePath: 'src/mocks/generated/handlers.ts',
        handlerFiles: ['posts', 'users', 'comments'],
        hasDelay: false,
        imports: [
          { from: './posts.ts', named: ['postsHandlers'] },
          { from: './users.ts', named: ['usersHandlers'] },
          { from: './comments.ts', named: ['commentsHandlers'] },
        ],
      };

      const result = generateMainFile(file);

      expect(result).toMatchSnapshot();
    });
  });
});
