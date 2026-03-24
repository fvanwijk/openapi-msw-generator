import { generateImports } from './helpers.js';
import type { MainFileModel } from '../model/types.js';

export function generateMainFile(file: MainFileModel): string {
  const imports = generateImports(file.imports);

  // Generate global delay handler if needed
  let delayHandler = '';
  if (file.hasDelay) {
    const delayValue = typeof file.delayValue === 'number' ? `${file.delayValue}` : '';
    delayHandler = `http.all('*', async () => {
    await delay(${delayValue});
  }),`;
  }

  // Generate handler array
  const handlerArrays = file.handlerFiles.map((name) => `...${name}Handlers`).join(',\n  ');
  let handlersArray = '';

  if (file.hasDelay) {
    handlersArray =
      handlerArrays.length > 0
        ? `export const handlers = [\n  ${delayHandler}\n  ${handlerArrays},\n];`
        : `export const handlers = [\n  ${delayHandler}\n];`;
  } else {
    handlersArray =
      handlerArrays.length > 0
        ? `export const handlers = [\n  ${handlerArrays},\n];`
        : `export const handlers = [];`;
  }

  const parts = [imports];
  parts.push(handlersArray);

  return parts.join('\n\n');
}
