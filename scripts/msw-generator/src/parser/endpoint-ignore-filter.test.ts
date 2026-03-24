import { describe, expect, it } from 'vitest';

import { filterIgnoredHandlers } from './endpoint-ignore-filter.js';
import type { ParsedHandler } from './types.js';
import type { EndpointIgnoreRule } from '../config/types.js';

function createHandler(overrides: Partial<ParsedHandler> = {}): ParsedHandler {
  return {
    isArray: false,
    method: 'get',
    path: '/posts',
    pathParams: [],
    statusCode: '200',
    ...overrides,
  };
}

describe('parser/endpoint-ignore-filter', () => {
  it('ignores by path glob and method', () => {
    const handlers: ParsedHandler[] = [
      createHandler({ method: 'get', path: '/internal/health' }),
      createHandler({ method: 'post', path: '/internal/health' }),
      createHandler({ method: 'get', path: '/posts' }),
    ];

    const rules: EndpointIgnoreRule[] = [{ method: 'get', path: '/internal/**' }];
    const result = filterIgnoredHandlers(handlers, rules);

    expect(result).toHaveLength(2);
    expect(result.map((h) => `${h.method}:${h.path}`)).toEqual([
      'post:/internal/health',
      'get:/posts',
    ]);
  });

  it('ignores all methods when method is undefined', () => {
    const handlers: ParsedHandler[] = [
      createHandler({ method: 'get', path: '/internal/health' }),
      createHandler({ method: 'post', path: '/internal/health' }),
      createHandler({ method: 'delete', path: '/posts/{id}' }),
    ];

    const rules: EndpointIgnoreRule[] = [{ path: '/internal/**' }];
    const result = filterIgnoredHandlers(handlers, rules);

    expect(result).toHaveLength(1);
    expect(result[0].path).toBe('/posts/{id}');
  });

  it('ignores by tag glob', () => {
    const handlers: ParsedHandler[] = [
      createHandler({ path: '/admin/reports', tags: ['admin', 'reports'] }),
      createHandler({ path: '/public/reports', tags: ['public'] }),
    ];

    const rules: EndpointIgnoreRule[] = [{ tag: 'admin*' }];
    const result = filterIgnoredHandlers(handlers, rules);

    expect(result).toHaveLength(1);
    expect(result[0].path).toBe('/public/reports');
  });

  it('keeps all handlers when no rules are provided', () => {
    const handlers: ParsedHandler[] = [
      createHandler({ path: '/a' }),
      createHandler({ method: 'post', path: '/b' }),
    ];

    const result = filterIgnoredHandlers(handlers, []);

    expect(result).toHaveLength(2);
  });
});
