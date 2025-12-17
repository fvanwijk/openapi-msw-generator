import type { GenerationModel } from './types.js';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function validateModel(model: GenerationModel): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Validate config
  if (!model.config.openApiPath) {
    errors.push('Config missing openApiPath');
  }
  if (!model.config.tsTypesPath) {
    errors.push('Config missing tsTypesPath');
  }

  // Validate path groups
  for (const group of model.pathGroups) {
    if (group.handlers.length === 0) {
      warnings.push(`Path group ${group.key} has no handlers`);
    }

    for (const handler of group.handlers) {
      if (!handler.name) {
        errors.push(`Handler in ${group.key} missing name`);
      }
      if (!handler.method) {
        errors.push(`Handler ${handler.name} missing method`);
      }
    }
  }

  // Validate schemas
  for (const [name, schema] of model.schemas) {
    if (!schema.name) {
      errors.push(`Schema missing name`);
    }
    if (!schema.tsType) {
      errors.push(`Schema ${name} missing tsType`);
    }

    // Check dependencies exist
    for (const dep of schema.dependencies) {
      if (!model.schemas.has(dep)) {
        errors.push(`Schema ${name} depends on non-existent schema ${dep}`);
      }
    }
  }

  // Validate handler files
  for (const file of model.files.handlers) {
    if (!file.fileName) {
      errors.push('Handler file missing fileName');
    }
    if (!file.filePath) {
      errors.push(`Handler file ${file.fileName} missing filePath`);
    }
    if (file.handlers.length === 0) {
      warnings.push(`Handler file ${file.fileName} has no handlers`);
    }
  }

  // Validate config files
  for (const file of model.files.configs) {
    if (!file.fileName) {
      errors.push('Config file missing fileName');
    }
    if (!file.filePath) {
      errors.push(`Config file ${file.fileName} missing filePath`);
    }
  }

  // Validate schema file
  if (!model.files.schemas.fileName) {
    errors.push('Schema file missing fileName');
  }

  // Validate main file
  if (!model.files.main.fileName) {
    errors.push('Main file missing fileName');
  }

  return {
    errors,
    valid: errors.length === 0,
    warnings,
  };
}
