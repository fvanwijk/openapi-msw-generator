import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";

export interface GenerateMswConfig {
  openApiPath: string;
  typesDir: string;
  globalDelay?: boolean | number;
}

export async function loadConfig(cwd: string): Promise<GenerateMswConfig> {
  const configPath = path.join(cwd, "generate-msw.config.ts");

  if (!fs.existsSync(configPath)) {
    console.error(
      "Error: generate-msw.config.ts not found in current directory"
    );
    console.error("Please create a generate-msw.config.ts file with:");
    console.error("export default {");
    console.error("  openApiPath: string,");
    console.error("  typesDir: string");
    console.error("}");
    process.exit(1);
  }

  try {
    const configUrl = pathToFileURL(configPath).href;
    const configModule = await import(configUrl);
    const config = configModule.default as GenerateMswConfig;

    if (!config.openApiPath || !config.typesDir) {
      console.error("Error: Invalid config file");
      console.error("Config must contain 'openApiPath' and 'typesDir'");
      process.exit(1);
    }

    // Set default globalDelay to true if not specified
    if (config.globalDelay === undefined) {
      config.globalDelay = true;
    }

    return config;
  } catch (error) {
    console.error("Error loading config file:", error);
    process.exit(1);
  }
}
