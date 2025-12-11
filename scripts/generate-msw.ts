#!/usr/bin/env node

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import type { OpenAPISpec } from "./generate-msw/types.js";
import { parseOpenAPI } from "./generate-msw/parser.js";
import {
  generateCombinedFile,
  generateMainHandlerFile,
} from "./generate-msw/code-generator.js";
import { loadConfig } from "./generate-msw/config-loader.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const cwd = process.cwd();
  const config = await loadConfig(cwd);

  const openApiPath = path.isAbsolute(config.openApiPath)
    ? config.openApiPath
    : path.join(cwd, config.openApiPath);

  if (!fs.existsSync(openApiPath)) {
    console.error(`Error: OpenAPI file not found at ${openApiPath}`);
    process.exit(1);
  }

  const spec: OpenAPISpec = JSON.parse(fs.readFileSync(openApiPath, "utf-8"));
  const { handlers, schemas } = parseOpenAPI(spec);
  const baseUrl = spec.servers?.[0]?.url || "";

  const mocksDir = path.join(cwd, "src", "mocks");

  if (!fs.existsSync(mocksDir)) {
    fs.mkdirSync(mocksDir, { recursive: true });
  }

  // Generate combined files (handlers + mocks) grouped by schema
  const schemaNames: string[] = [];
  const usePerHandlerDelay = config.globalDelay === false;

  for (const [schemaName, schemaHandlers] of handlers.entries()) {
    if (schemaName === "default") {
      // Skip default group (handlers without schemas)
      continue;
    }

    if (!schemas[schemaName]) {
      // Skip if no schema found
      continue;
    }

    schemaNames.push(schemaName);
    const combinedContent = generateCombinedFile(
      schemaName,
      schemaHandlers,
      baseUrl,
      schemas[schemaName],
      schemas,
      config.typesDir,
      usePerHandlerDelay
    );
    const fileName = `${schemaName}.ts`;
    fs.writeFileSync(path.join(mocksDir, fileName), combinedContent);
    console.log(`Generated mocks/${fileName}`);
  }

  // Generate main handlers file
  const mainHandlerContent = generateMainHandlerFile(
    schemaNames,
    config.globalDelay ?? true
  );
  fs.writeFileSync(path.join(mocksDir, "handlers.ts"), mainHandlerContent);
  console.log("Generated handlers.ts");

  console.log("\n✅ MSW handlers and mocks generated successfully!");
}

main().catch((error) => {
  console.error("Error generating handlers:", error);
  process.exit(1);
});
