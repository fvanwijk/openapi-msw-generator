import type { ResolvedConfig } from '../../config/types.js';
import type { PathGroup } from '../../parser/path-grouper.js';
import {
  convertPathParams,
  getHandlerName,
  toCamelCase,
  toPascalCase,
} from '../../utils/string-utils.js';
import type { HandlerModel, PathGroupModel, SchemaModel } from '../types.js';

export function getHandlerResourceName(path: string): string {
  const segments = path.split('/').filter(Boolean);
  const resourceSegments = segments
    .map((segment, index) => {
      if (/^\{[^/]+\}$/.test(segment)) {
        return undefined;
      }

      const nextSegment = segments[index + 1];
      return /^\{[^/]+\}$/.test(nextSegment ?? '') ? segment.replace(/s$/, '') : segment;
    })
    .filter((segment): segment is string => Boolean(segment));

  return toCamelCase(resourceSegments.join('-'));
}

function inferPrimarySchemaFromPath(
  path: string,
  schemas: Map<string, SchemaModel>,
): string | undefined {
  const resourceSegments = path
    .split('/')
    .filter(Boolean)
    .filter((segment) => !/^\{[^/]+\}$/.test(segment));
  const lastResourceSegment = resourceSegments.at(-1);

  if (!lastResourceSegment) {
    return undefined;
  }

  const candidates = [lastResourceSegment.replace(/s$/, ''), lastResourceSegment]
    .filter(Boolean)
    .map((segment) => segment.toLowerCase())
    .flatMap((segment) => [segment, toPascalCase(segment).toLowerCase()]);

  const uniqueCandidates = [...new Set(candidates)];

  for (const candidate of uniqueCandidates) {
    for (const [schemaKey, schema] of schemas) {
      if (
        schemaKey.toLowerCase() === candidate ||
        schema.name.toLowerCase() === candidate ||
        schema.tsType.toLowerCase() === candidate
      ) {
        return schema.name;
      }
    }
  }

  return undefined;
}

export function buildPathGroupModels(
  pathGroups: PathGroup[],
  schemas: Map<string, SchemaModel>,
  config: ResolvedConfig,
): PathGroupModel[] {
  return pathGroups.map((group) => {
    const collectionGetHandler = group.handlers.find((handler) => handler.method === 'get');
    const collectionPostHandler = group.handlers.find((handler) => handler.method === 'post');
    const primarySchema =
      collectionGetHandler?.responseSchema ??
      collectionPostHandler?.requestSchema ??
      inferPrimarySchemaFromPath(group.handlers[0]?.path ?? group.key, schemas);

    const handlers: HandlerModel[] = group.handlers.map((handler) => {
      const convertedPath = convertPathParams(handler.path);
      const mswPath = config.baseUrl + convertedPath;
      const hasParams = handler.pathParams.length > 0;
      const resourceName = getHandlerResourceName(handler.path);
      const handlerName = getHandlerName(handler.method, resourceName);
      const useCollection =
        !!handler.responseSchema ||
        (handler.method === 'post' && !!handler.requestSchema) ||
        (['put', 'patch'].includes(handler.method) && hasParams) ||
        (handler.method === 'delete' && (!!primarySchema || hasParams));

      return {
        isArray: handler.isArray,
        method: handler.method,
        mswPath,
        name: handlerName,
        operationId: handler.operationId,
        path: handler.path,
        pathParams: handler.pathParams,
        requestSchema: handler.requestSchema ? handler.requestSchema : undefined,
        responseSchema: handler.responseSchema ? handler.responseSchema : undefined,
        statusCode: handler.statusCode,
        useCollection,
      };
    });

    const allParams = new Map<string, string>();
    for (const handler of handlers) {
      for (const param of handler.pathParams) {
        allParams.set(param.name, param.type);
      }
    }
    const pathParams = Array.from(allParams.entries()).map(([name, type]) => ({
      name,
      type,
    }));

    const needsMapToQueryCondition = handlers.some(
      (h) => ['get', 'put', 'patch', 'delete'].includes(h.method) && h.pathParams.length > 0,
    );
    const needsMapToCollectionItem = handlers.some(
      (h) =>
        ['post', 'put', 'patch'].includes(h.method) && (h.pathParams.length > 0 || h.requestSchema),
    );

    return {
      ...group,
      handlers,
      needsMapToCollectionItem,
      needsMapToQueryCondition,
      pathParams,
      primarySchema,
    };
  });
}
