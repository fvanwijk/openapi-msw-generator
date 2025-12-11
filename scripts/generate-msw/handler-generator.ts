import type { Handler } from "./types.js";
import { toPascalCase } from "./string-utils.js";

function getHttpMethod(method: string): string {
  const methodMap: Record<string, string> = {
    get: "get",
    post: "post",
    put: "put",
    delete: "delete",
    patch: "patch",
  };
  return methodMap[method.toLowerCase()] || "get";
}

export function generateHandlerCode(
  handler: Handler,
  baseUrl: string,
  usePerHandlerDelay: boolean = false
): string {
  const httpMethod = getHttpMethod(handler.method);
  // Convert OpenAPI path params {id} to MSW format :id
  const mswPath = handler.path.replace(/\{([^}]+)\}/g, ":$1");
  const fullUrl = `*${mswPath}`;
  const hasParams = handler.pathParams && handler.pathParams.length > 0;

  let handlerBody = "";
  let genericArgs = "";
  const delayLine = usePerHandlerDelay ? "\n  await delay();" : "";

  // Generate TypeScript type for path params
  let pathParamsType = "never";
  if (hasParams && handler.pathParams) {
    const paramTypes = handler.pathParams
      .map((param) => `${param.name}: string`)
      .join("; ");
    pathParamsType = `{ ${paramTypes} }`;
  }

  // Parse status code to determine response type
  const statusCode = parseInt(handler.statusCode, 10);
  const isNoContent = statusCode === 204 || statusCode === 205;

  if (!handler.responseSchema) {
    // No schema, return appropriate response based on status code
    genericArgs = hasParams ? `<${pathParamsType}>` : "";
    if (isNoContent) {
      handlerBody = `${delayLine}\n  return new HttpResponse(null, { status: ${statusCode} });`;
    } else {
      handlerBody = `${delayLine}\n  return HttpResponse.json({});`;
    }
  } else {
    const typeName = toPascalCase(handler.responseSchema);

    if (handler.method === "get" && !hasParams && handler.isArray) {
      // GET all items (array)
      genericArgs = `<never, never, ${typeName}[]>`;
      handlerBody = `${delayLine}\n  return HttpResponse.json(create${typeName}s());`;
    } else if (handler.method === "get" && hasParams) {
      // GET single item
      genericArgs = `<${pathParamsType}, never, ${typeName}>`;
      const paramDestructure = handler
        .pathParams!.map((p) => p.name)
        .join(", ");
      const paramConversions = handler
        .pathParams!.map((p) =>
          p.type === "number" ? `${p.name}: Number(${p.name})` : `${p.name}`
        )
        .join(", ");
      handlerBody = `  const { ${paramDestructure} } = params;${delayLine}
  return HttpResponse.json(create${typeName}({ ${paramConversions} }));`;
    } else if (handler.method === "post") {
      // POST create item
      genericArgs = `<never, ${typeName}, ${typeName}>`;
      if (handler.requestSchema === handler.responseSchema) {
        handlerBody = `  const body = await request.json();${delayLine}
  return HttpResponse.json(body);`;
      } else {
        handlerBody = `  const body = await request.json();${delayLine}
  return HttpResponse.json(create${typeName}(body));`;
      }
    } else if (handler.method === "put" || handler.method === "patch") {
      // PUT/PATCH update item
      genericArgs = `<${pathParamsType}, Partial<${typeName}>, ${typeName}>`;
      if (handler.requestSchema === handler.responseSchema) {
        const paramDestructure =
          handler.pathParams?.map((p) => p.name).join(", ") || "";
        handlerBody = `  const { ${paramDestructure} } = params;
  const body = await request.json();${delayLine}
  return HttpResponse.json(body);`;
      } else {
        const paramDestructure =
          handler.pathParams?.map((p) => p.name).join(", ") || "";
        const paramConversions =
          handler.pathParams
            ?.map((p) =>
              p.type === "number" ? `${p.name}: Number(${p.name})` : `${p.name}`
            )
            .join(", ") || "";
        handlerBody = `  const { ${paramDestructure} } = params;
  const body = await request.json();${delayLine}
  return HttpResponse.json(create${typeName}({ ...body, ${paramConversions} }));`;
      }
    } else if (handler.method === "delete") {
      // DELETE item
      genericArgs = `<${pathParamsType}>`;
      handlerBody = `${delayLine}\n  return new HttpResponse(null, { status: 204 });`;
    } else {
      // Default fallback
      genericArgs = `<never, never, ${typeName}>`;
      handlerBody = `${delayLine}\n  return HttpResponse.json(create${typeName}());`;
    }
  }

  const signature = hasParams
    ? `async ({ params, request })`
    : `async ({ request })`;

  return `export const ${handler.name} = http.${httpMethod}${genericArgs}("${fullUrl}", ${signature} => {
${handlerBody}
});`;
}
