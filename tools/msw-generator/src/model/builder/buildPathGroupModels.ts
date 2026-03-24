import type { ResolvedConfig } from '../../config/types.js';
import type { PathGroup } from '../../parser/path-grouper.js';
import { convertPathParams, getHandlerName } from '../../utils/string-utils.js';
import type { HandlerModel, PathGroupModel, SchemaModel } from '../types.js';

export function buildPathGroupModels(
  pathGroups: PathGroup[],
  schemas: Map<string, SchemaModel>,
  config: ResolvedConfig,
): PathGroupModel[] {
  return pathGroups.map((group) => {
    const handlers: HandlerModel[] = group.handlers.map((handler) => {
      const convertedPath = convertPathParams(handler.path);
      const mswPath = config.baseUrl + convertedPath;
      const hasParams = handler.pathParams.length > 0;
      const isCollectionGet = handler.method === 'get' && handler.isArray;
      const resourceName =
        hasParams && !isCollectionGet ? group.identifier.replace(/s$/, '') : group.identifier;
      const handlerName = getHandlerName(handler.method, resourceName);
      const useCollection =
        !!handler.responseSchema ||
        (handler.method === 'post' && !!handler.requestSchema) ||
        (['put', 'patch', 'delete'].includes(handler.method) && hasParams);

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

    let primarySchema: string | undefined;
    const getHandler = handlers.find((h) => h.method === 'get');
    const postHandler = handlers.find((h) => h.method === 'post');

    if (getHandler?.responseSchema) {
      primarySchema = getHandler.responseSchema;
    } else if (postHandler?.requestSchema) {
      primarySchema = postHandler.requestSchema;
    }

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
