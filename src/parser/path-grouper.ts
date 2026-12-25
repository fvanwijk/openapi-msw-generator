import type { ParsedHandler } from './types.js';
import { toCamelCase } from '../utils/string-utils.js';

export interface PathGroup {
  key: string;
  identifier: string;
  fileName: string;
  handlers: ParsedHandler[];
}

/**
 * Groups handlers by path according to REST resource patterns:
 * 1. Collection paths (e.g., /posts, /users): Keep as-is
 * 2. Item paths (e.g., /posts/:id, /users/{id}): Group with collection
 * 3. Sub-resources (e.g., /posts/:id/comments): Separate group
 * 4. POST requests: Always keep the full path (creates new resources)
 * 5. GET/PUT/PATCH/DELETE with trailing param: Group with collection (remove trailing param)
 */
export function groupHandlersByPath(handlers: ParsedHandler[]): PathGroup[] {
  const groups = new Map<string, ParsedHandler[]>();

  for (const handler of handlers) {
    const groupKey = getResourceGroupKey(handler.path, handler.method);

    if (!groups.has(groupKey)) {
      groups.set(groupKey, []);
    }
    groups.get(groupKey)!.push(handler);
  }

  // Convert to PathGroup array
  const pathGroups: PathGroup[] = [];
  for (const [key, handlers] of groups) {
    const identifier = pathToIdentifier(key);
    const fileName = pathToFileName(key);

    pathGroups.push({
      fileName,
      handlers,
      identifier,
      key,
    });
  }

  return pathGroups;
}

/**
 * Determines the resource group key for a path and method.
 * This is the core logic that determines how handlers are grouped.
 */
export function getResourceGroupKey(path: string, method: string): string {
  // Normalize path parameters
  const normalized = path.replace(/\{([^}]+)\}/g, ':$1');

  // Always keep POST paths as-is (they create new resources)
  if (method === 'post') {
    return normalized;
  }

  // Split path into segments
  const segments = normalized.split('/').filter(Boolean);

  // If last segment is a parameter, remove it for grouping
  if (segments.length > 0 && segments[segments.length - 1].startsWith(':')) {
    segments.pop();
  }

  return '/' + segments.join('/');
}
/**
 * Converts a path to a camelCase identifier.
 * Examples:
 * - /posts → posts
 * - /posts/:id/comments → postsComments
 * - /posts/:id/author → postsAuthor
 */
export function pathToIdentifier(path: string): string {
  const parts = path
    .replace(/^\//, '')
    .split('/')
    .filter(Boolean)
    .map((segment, index, segments) => {
      if (segment.startsWith(':') || /^\{[^}]+\}$/.test(segment)) {
        return undefined;
      }

      const nextSegment = segments[index + 1];
      return nextSegment?.startsWith(':') || /^\{[^}]+\}$/.test(nextSegment ?? '')
        ? segment.replace(/s$/, '')
        : segment;
    })
    .filter((segment): segment is string => Boolean(segment));

  return toCamelCase(parts.join('-'));
}

/**
 * Converts a path to a file name.
 * Examples:
 * - /posts → posts.ts
 * - /posts/:id/comments → postsComments.ts
 * - /posts/:id/author → postsAuthor.ts
 */
export function pathToFileName(path: string): string {
  const parts = path
    .replace(/^\//, '')
    .split('/')
    .filter(Boolean)
    .map((segment, index, segments) => {
      if (segment.startsWith(':') || /^\{[^}]+\}$/.test(segment)) {
        return undefined;
      }

      const nextSegment = segments[index + 1];
      return nextSegment?.startsWith(':') || /^\{[^}]+\}$/.test(nextSegment ?? '')
        ? segment.replace(/s$/, '')
        : segment;
    })
    .filter((segment): segment is string => Boolean(segment));

  return `${toCamelCase(parts.join('-'))}.ts`;
}
