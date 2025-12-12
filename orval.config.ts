import { defineConfig } from "orval";

export default defineConfig({
  placeholderApi: {
    input: "./openapi.json",
    output: {
      baseUrl: {
        getBaseUrlFromSpecification: true,
      },
      indexFiles: false,
      mode: "single",
      override: {
        fetch: {
          includeHttpResponseReturnType: false,
        },
        mutator: {
          name: "customFetch",
          path: "./src/customFetch.ts",
        },
        query: {
          signal: true,
          useQuery: true,
          useSuspenseQuery: true,
        },
      },
      client: "react-query",
      httpClient: "fetch",
      prettier: true,
      target: "./src/generated/placeholderApi.ts",
    },
  },
});
