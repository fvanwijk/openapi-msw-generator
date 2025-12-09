import { defineConfig } from "orval";

export default defineConfig({
  jsonPlaceholderApi: {
    input: "./openapi.json",
    output: {
      baseUrl: {
        getBaseUrlFromSpecification: true,
      },
      client: "react-query",
      httpClient: "fetch",
      prettier: true,
      target: "./src/generated",
    },
  },
});
