import { generateImports } from './helpers.js';
import type { MainFileModel } from '../model/types.js';

export function generateMainFile(file: MainFileModel): string {
  const imports = generateImports(file.imports);

  // Generate delay handler if needed
  let delayHandler = '';
  if (file.hasDelay) {
    const delayValue = typeof file.delayValue === 'number' ? `${file.delayValue}` : '';
    delayHandler = `const delayHandler = delay(${delayValue});`;
  }

  // Generate handler array
  const handlerArrays = file.handlerFiles.map((name) => `...${name}Handlers`).join(',\n  ');
  const handlersArray = file.hasDelay
    ? `export const handlers = [\n  delayHandler,\n  ${handlerArrays},\n];`
    : `export const handlers = [\n  ${handlerArrays},\n];`;

  const parts = [imports];
  if (delayHandler) {
    parts.push(delayHandler);
  }
  parts.push(handlersArray);

  return parts.join('\n\n');
}
