import micromatch from 'micromatch';

import type { ParsedHandler } from './types.js';
import type { EndpointIgnoreRule } from '../config/types.js';

export function filterIgnoredHandlers(
  handlers: ParsedHandler[],
  ignoreRules: EndpointIgnoreRule[],
): ParsedHandler[] {
  if (ignoreRules.length === 0) {
    return handlers;
  }

  return handlers.filter((handler) => !isIgnoredHandler(handler, ignoreRules));
}

function isIgnoredHandler(handler: ParsedHandler, ignoreRules: EndpointIgnoreRule[]): boolean {
  return ignoreRules.some((rule) => {
    if ('tag' in rule) {
      const tags = handler.tags || [];
      return tags.some((tag) => matchesGlob(rule.tag, tag));
    }

    if (!matchesGlob(rule.path, handler.path)) {
      return false;
    }

    if (!rule.method) {
      return true;
    }

    return rule.method.toLowerCase() === handler.method.toLowerCase();
  });
}

function matchesGlob(pattern: string, value: string): boolean {
  return micromatch.isMatch(value, pattern, {
    dot: true,
    nocase: true,
  });
}
