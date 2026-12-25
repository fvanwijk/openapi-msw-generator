#!/usr/bin/env node

import { cliToConfig, parseCLI, showHelp } from './cli.js';
import { loadConfig } from './config/loader.js';
import { generateFiles, runPostHooks } from './generator/file-generator.js';
import { buildGenerationModel } from './model/builder/buildGenerationModel.js';
import { validateModel } from './model/validator.js';
import { filterIgnoredHandlers } from './parser/endpoint-ignore-filter.js';
import { parseOpenAPI, parseOpenAPISpec } from './parser/openapi-parser.js';
import { groupHandlersByPath } from './parser/path-grouper.js';
import { analyzeSchemas } from './parser/schema-analyzer.js';

async function main() {
  try {
    // Parse CLI arguments
    const cliOptions = parseCLI();

    if (cliOptions.help) {
      showHelp();
      process.exit(0);
    }

    console.log('🚀 MSW Generator\n');

    // Load config
    console.log('Loading configuration...');
    const cliConfig = cliToConfig(cliOptions);
    const configPath = cliOptions.config || './msw-generator.config.ts';
    const config = await loadConfig(configPath, cliConfig);
    console.log(`  ✓ Config loaded`);

    // Parse OpenAPI spec
    console.log('\nParsing OpenAPI specification...');
    const spec = parseOpenAPISpec(config.openApiPath);
    console.log(`  ✓ OpenAPI spec loaded: ${spec.info.title} v${spec.info.version}`);

    const { handlers, schemas } = parseOpenAPI(spec);
    console.log(`  ✓ Found ${handlers.length} handlers`);

    const filteredHandlers = filterIgnoredHandlers(handlers, config.ignoreEndpoints);
    if (filteredHandlers.length !== handlers.length) {
      console.log(
        `  ✓ Ignored ${handlers.length - filteredHandlers.length} handlers via ignoreEndpoints`,
      );
    }
    console.log(`  ✓ ${filteredHandlers.length} handlers after filtering`);
    console.log(`  ✓ Found ${schemas.size} schemas`);

    // Group handlers by path
    console.log('\nGrouping handlers by path...');
    const pathGroups = groupHandlersByPath(filteredHandlers);
    console.log(`  ✓ Grouped into ${pathGroups.length} path groups`);

    // Analyze schemas
    console.log('\nAnalyzing schema dependencies...');
    const analysis = analyzeSchemas(schemas, filteredHandlers);
    console.log(`  ✓ Used schemas: ${analysis.usedSchemas.size}`);

    // Build generation model
    console.log('\nBuilding generation model...');
    const model = buildGenerationModel(config, pathGroups, schemas, analysis);
    console.log(`  ✓ Model built`);

    // Validate model
    console.log('\nValidating model...');
    const validation = validateModel(model);
    if (!validation.valid) {
      console.error('❌ Model validation failed:');
      validation.errors.forEach((err) => console.error(`  • ${err}`));
      process.exit(1);
    }
    if (validation.warnings.length > 0) {
      console.warn('⚠️  Warnings:');
      validation.warnings.forEach((warn) => console.warn(`  • ${warn}`));
    }
    console.log(`  ✓ Model valid`);

    // Generate files
    console.log('\nGeneration plan:');
    console.log(`  • ${model.files.handlers.length} handler files`);
    console.log(`  • ${model.files.configs.length} config files`);
    console.log(`  • ${model.files.factories ? 1 : 'No'} factories file`);
    console.log(`  • 1 schema file`);
    console.log(`  • 1 main handler file`);

    await generateFiles(model);

    // Run post hooks
    if (config.postHooks.length > 0) {
      await runPostHooks(config.postHooks);
    }

    console.log('\n✨ Done!\n');
  } catch (error) {
    console.error('\n❌ Error:', error);
    process.exit(1);
  }
}

main();
