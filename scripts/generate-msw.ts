#!/usr/bin/env node

import { execSync } from "child_process";
import fs from "fs";
import path from "path";

import {
  generateCombinedFile,
  generateMainHandlerFile,
} from "./generate-msw/code-generator.js";
import { loadConfig } from "./generate-msw/config-loader.js";
import { generateDefaultFile } from "./generate-msw/mock-factory.js";
import { parseOpenAPI } from "./generate-msw/parser.js";
import { generateSchemasFile } from "./generate-msw/schema-generator.js";
import { toCamelCase } from "./generate-msw/string-utils.js";
import type { OpenAPISpec } from "./generate-msw/types.js";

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

  // Clear generated files if clear flag is set
  if (config.clear) {
    console.log("🗑️  Clearing generated mock files...");
    const entries = fs.readdirSync(mocksDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(mocksDir, entry.name);
      // Never delete browser.ts
      if (entry.name === "browser.ts") continue;

      if (entry.isDirectory()) {
        fs.rmSync(fullPath, { force: true, recursive: true });
      } else {
        fs.unlinkSync(fullPath);
      }
    }
  }

  // Generate combined files (handlers + mocks) grouped by schema
  const schemaNameMap = new Map<string, string>(); // Map of fileName -> identifierName
  const usePerHandlerDelay = config.globalDelay === false;

  // Collect path parameters for each schema
  const schemaPathParams = new Map<string, Set<string>>();
  for (const [schemaName, schemaHandlers] of handlers.entries()) {
    if (schemaName === "default" || !schemas[schemaName]) continue;

    const pathParamNames = new Set<string>();
    for (const handler of schemaHandlers) {
      if (handler.pathParams) {
        handler.pathParams.forEach((param) => pathParamNames.add(param.name));
      }
    }
    schemaPathParams.set(schemaName, pathParamNames);
  }

  // Generate schemas file
  const schemasContent = generateSchemasFile(schemas, config.tsTypesPath);
  const schemasPath = path.join(mocksDir, "schemas.ts");
  fs.writeFileSync(schemasPath, schemasContent);
  console.log(`Generated ${path.relative(cwd, schemasPath)}`);

  // Generate individual default files in config directory
  const configDir = path.join(mocksDir, "config");
  if (!fs.existsSync(configDir)) {
    fs.mkdirSync(configDir, { recursive: true });
  }

  for (const [schemaName, schema] of Object.entries(schemas)) {
    // Skip enum schemas - they don't need config files
    if (schema.enum) continue;

    const identifierName = toCamelCase(schemaName);
    const configFileName = `${identifierName}.ts`;
    const configFilePath = path.join(configDir, configFileName);

    // Generate file if it doesn't exist (won't overwrite manual edits)
    // Or if force flag is set, always regenerate
    if (!fs.existsSync(configFilePath) || config.force) {
      const pathParams = schemaPathParams.get(schemaName) || new Set<string>();
      const defaultContent = generateDefaultFile(
        schemaName,
        schema,
        schemas,
        config.tsTypesPath,
        pathParams
      );
      fs.writeFileSync(configFilePath, defaultContent);
      console.log(`Generated ${path.relative(cwd, configFilePath)}`);
    }
  }

  for (const [schemaName, schemaHandlers] of handlers.entries()) {
    if (schemaName === "default") {
      // Skip default group (handlers without schemas)
      continue;
    }

    if (!schemas[schemaName]) {
      // Skip if no schema found
      continue;
    }

    const identifierName = toCamelCase(schemaName);
    const fileName = identifierName; // Use sanitized name as file name
    schemaNameMap.set(fileName, identifierName);

    const combinedContent = generateCombinedFile(
      schemaName,
      schemaHandlers,
      baseUrl,
      schemas[schemaName],
      schemas,
      config.tsTypesPath,
      usePerHandlerDelay,
      true // Enable collections with generated schemas
    );
    const fileNameWithExt = `${fileName}.ts`;
    const schemaPath = path.join(mocksDir, fileNameWithExt);
    fs.writeFileSync(schemaPath, combinedContent);
    console.log(`Generated ${path.relative(cwd, schemaPath)}`);
  }

  // Generate main handlers file
  const mainHandlerContent = generateMainHandlerFile(
    schemaNameMap,
    config.globalDelay ?? true
  );
  const handlersPath = path.join(mocksDir, "handlers.ts");
  fs.writeFileSync(handlersPath, mainHandlerContent);
  console.log(`Generated ${path.relative(cwd, handlersPath)}`);

  console.log("\n✅ MSW handlers and mocks generated successfully!");

  // Run post hooks if configured
  if (config.postHooks && config.postHooks.length > 0) {
    console.log("\n📦 Running post hooks...");
    for (const hook of config.postHooks) {
      console.log(`Running: ${hook}`);
      try {
        execSync(hook, { cwd, stdio: "inherit" });
      } catch {
        console.error(`Warning: Post hook failed: ${hook}`);
      }
    }
  }
}

main().catch((error) => {
  console.error("Error generating handlers:", error);
  process.exit(1);
});
