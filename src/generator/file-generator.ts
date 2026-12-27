import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { basename, dirname, resolve } from 'path';

import type { GenerationModel, Import } from '../model/types.js';
import {
  addMissingDeclarations,
  generateConfigFile,
  generateFactoriesFile,
  generateSeedFile,
  getConfigImports,
  moveDeclarations,
} from '../templates/config/config.js';
import { generateHandlerFile } from '../templates/handler.js';
import { generateMainFile } from '../templates/main.js';
import { generateSchemaFile } from '../templates/schema.js';
import {
  getCollectionItemTypeName,
  getConfigFileName,
  getSchemaVariableName,
  getSeedFileName,
  getSeedFunctionName,
} from '../utils/string-utils.js';

export async function generateFiles(model: GenerationModel): Promise<void> {
  const { config, files } = model;
  const outputPath = config.outputPath || 'src/mocks';

  // Clean generated directory if requested
  if (config.clean) {
    const generatedDir = resolve(process.cwd(), outputPath, 'generated');
    if (existsSync(generatedDir)) {
      console.log('Cleaning generated directory...');
      rmSync(generatedDir, { force: true, recursive: true });
    }
  }

  // Clean config directory if force flag is set
  if (config.clean && config.force) {
    const configDir = resolve(process.cwd(), outputPath, 'config');
    if (existsSync(configDir)) {
      console.log('Cleaning config directory (force mode)...');
      rmSync(configDir, { force: true, recursive: true });
    }
  }

  // Generate handler files
  console.log(`\nGenerating ${files.handlers.length} handler file(s)...`);
  for (const file of files.handlers) {
    const content = generateHandlerFile(file);
    await writeFile(file.filePath, content);
  }

  // Generate config files
  console.log(`\nGenerating ${files.configs.length} config file(s)...`);
  for (const file of files.configs) {
    const filePath = resolve(process.cwd(), file.filePath);

    // Find path params for this schema (case-insensitive comparison)
    const pathGroup = model.pathGroups.find(
      (g) => getConfigFileName(g.identifier) === file.fileName,
    );
    const pathParams = pathGroup?.pathParams || [];

    const seedFileName = getSeedFileName(file.fileName);
    const seedFilePath = getSeedFileName(file.filePath);

    // Config files of older versions also held what the seed file holds now
    if (existsSync(filePath) && !existsSync(seedFilePath) && !config.force) {
      const result = moveDeclarations(
        readFileSync(filePath, 'utf-8'),
        [
          getCollectionItemTypeName(file.schema.name),
          getSchemaVariableName(file.schema.name),
          getSeedFunctionName(file.schema.name),
        ],
        { source: `./${file.fileName}`, target: `./${seedFileName}` },
      );
      if (result) {
        console.log(`  Moving declarations from ${file.fileName} to ${seedFileName}`);
        await writeFile(seedFilePath, result.moved);
        await writeFile(file.filePath, result.kept);
        if (result.borrowed.length) {
          console.warn(
            `  ⚠️  ${seedFileName} imports ${result.borrowed.join(', ')} from ${file.fileName}, so ${file.fileName} must not import its collection`,
          );
        }
      }
    }

    await writeScaffold(
      seedFilePath,
      generateSeedFile(file, pathParams),
      file.imports,
      config.force,
    );
    await writeScaffold(
      file.filePath,
      generateConfigFile(file, pathParams),
      getConfigImports(file),
      config.force,
    );
  }

  if (files.factories) {
    // Generate factories file
    console.log('\nGenerating factories file...');

    // Skip if file exists and force is false
    if (existsSync(files.factories.filePath) && !config.force) {
      console.log(
        `  Adding new factories to ${files.factories.fileName} (use --force to regenerate entire file)`,
      );
    }
    const content = generateFactoriesFile(files.factories, config.force);
    await writeFile(files.factories.filePath, content);
  }

  // Generate schema file
  console.log('\nGenerating schema file...');
  const schemaContent = generateSchemaFile();
  await writeFile(files.schemas.filePath, schemaContent);

  // Generate main handler file
  console.log('\nGenerating main handler file...');
  const mainContent = generateMainFile(files.main);
  await writeFile(files.main.filePath, mainContent);

  console.log('\n✅ Generation complete!');
}

// Keeps the existing code of an editable file, unless force is true
async function writeScaffold(
  filePath: string,
  content: string,
  imports: Import[],
  force: boolean,
): Promise<void> {
  const resolvedPath = resolve(process.cwd(), filePath);

  if (!existsSync(resolvedPath) || force) {
    await writeFile(filePath, content);
    return;
  }

  const updated = addMissingDeclarations(readFileSync(resolvedPath, 'utf-8'), content, imports);
  if (updated) {
    console.log(`  Adding missing code to ${basename(filePath)}`);
    await writeFile(filePath, updated);
  } else {
    console.log(`  Skipping ${basename(filePath)} (already exists, use --force to overwrite)`);
  }
}

async function writeFile(filePath: string, content: string): Promise<void> {
  const resolvedPath = resolve(process.cwd(), filePath);
  const dir = dirname(resolvedPath);

  // Create directory if it doesn't exist
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }

  writeFileSync(resolvedPath, content, 'utf-8');
  console.log(`  ✓ ${filePath}`);
}

export async function runPostHooks(hooks: string[]): Promise<void> {
  if (hooks.length === 0) return;

  console.log('\nRunning post hooks...');
  const { exec } = await import('child_process');
  const { promisify } = await import('util');
  const execAsync = promisify(exec);

  const failed: string[] = [];
  for (const hook of hooks) {
    console.log(`  Running: ${hook}`);
    try {
      const { stdout, stderr } = await execAsync(hook);
      if (stdout) console.log(stdout);
      if (stderr) console.error(stderr);
    } catch (error) {
      console.error(error);
      failed.push(hook);
    }
  }

  if (failed.length) {
    throw new Error(`Post hook(s) failed: ${failed.join(', ')}`);
  }
}
