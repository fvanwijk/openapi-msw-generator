import { execSync } from 'child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { join, resolve } from 'path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { runPostHooks } from '../generator/file-generator';
const TEST_DIR = resolve(__dirname, '../../test-output');
const FIXTURES_DIR = resolve(__dirname, './fixtures');

/**
 * Helper function to run the generator with a fixture
 */
function runGenerator(fixtureName: string, outputDir: string): void {
  const openApiPath = join(FIXTURES_DIR, `${fixtureName}-openapi.json`);
  const typesPath = join(FIXTURES_DIR, `${fixtureName}-types.ts`);

  // Create config file
  const configPath = join(outputDir, 'test.config.ts');
  writeFileSync(
    configPath,
    `export default {
  openApiPath: '${openApiPath}',
  tsTypesPath: '${typesPath}',
  clean: true,
  force: true,
};`,
  );

  // Run generator
  const generatorDir = resolve(__dirname, '../..');
  const distExists = existsSync(join(generatorDir, 'dist'));

  if (!distExists) {
    execSync('npm run build', { cwd: generatorDir, stdio: 'inherit' });
  }

  try {
    execSync(`node ${join(generatorDir, 'dist/index.js')} --config ${configPath}`, {
      cwd: outputDir,
      encoding: 'utf-8',
      stdio: 'pipe',
    });
  } catch (error) {
    logGeneratorError(error);
    throw error;
  }
}

function logGeneratorError(error: unknown): void {
  const { message, stderr, stdout } = error as Error & { stderr?: string; stdout?: string };
  console.error('Generator failed:', stdout || stderr || message);
}

describe('Integration Tests', () => {
  beforeEach(() => {
    // Clean and create test directory
    if (existsSync(TEST_DIR)) {
      rmSync(TEST_DIR, { force: true, recursive: true });
    }
    mkdirSync(TEST_DIR, { recursive: true });
  });

  afterEach(() => {
    // Clean up test directory
    if (existsSync(TEST_DIR)) {
      rmSync(TEST_DIR, { force: true, recursive: true });
    }
  });

  describe('Complete CRUD Operations', () => {
    it('generates complete handler file with all HTTP verbs', () => {
      runGenerator('complete-crud', TEST_DIR);

      const generatedDir = join(TEST_DIR, 'src/mocks/generated');
      const configDir = join(TEST_DIR, 'src/mocks/config');

      // Verify all expected files exist
      expect(existsSync(join(generatedDir, 'handlers.ts'))).toBe(true);
      expect(existsSync(join(generatedDir, 'schemas.ts'))).toBe(true);
      expect(existsSync(join(generatedDir, 'posts.ts'))).toBe(true);
      expect(existsSync(join(configDir, 'posts.ts'))).toBe(true);

      // Snapshot the complete generated handler file
      const handlersContent = readFileSync(join(generatedDir, 'posts.ts'), 'utf-8');
      expect(handlersContent).toMatchSnapshot('complete-crud-handlers');

      // Snapshot the config file
      const configContent = readFileSync(join(configDir, 'posts.ts'), 'utf-8');
      expect(configContent).toMatchSnapshot('complete-crud-config');

      // Snapshot the schemas file
      const schemasContent = readFileSync(join(generatedDir, 'schemas.ts'), 'utf-8');
      expect(schemasContent).toMatchSnapshot('complete-crud-schemas');

      // Snapshot the main handlers file
      const mainContent = readFileSync(join(generatedDir, 'handlers.ts'), 'utf-8');
      expect(mainContent).toMatchSnapshot('complete-crud-main');
    });
  });

  describe('POST-only Endpoints', () => {
    it('generates handler for POST endpoint with no response schema', () => {
      runGenerator('post-only', TEST_DIR);

      const generatedDir = join(TEST_DIR, 'src/mocks/generated');

      // Verify handler file exists
      expect(existsSync(join(generatedDir, 'notifications.ts'))).toBe(true);

      // Snapshot the handler file
      const handlersContent = readFileSync(join(generatedDir, 'notifications.ts'), 'utf-8');
      expect(handlersContent).toMatchSnapshot('post-only-handlers');

      // Config file may be created for request schema - snapshot if exists
      const configDir = join(TEST_DIR, 'src/mocks/config');
      if (existsSync(configDir)) {
        const configContent = readFileSync(join(configDir, 'notifications.ts'), 'utf-8');
        expect(configContent).toMatchSnapshot('post-only-config');
      }
    });
  });

  describe('Nested Resources', () => {
    it('generates handlers for nested resource paths', () => {
      runGenerator('nested-resources', TEST_DIR);

      const generatedDir = join(TEST_DIR, 'src/mocks/generated');
      const configDir = join(TEST_DIR, 'src/mocks/config');

      // Verify nested resource file was created
      expect(existsSync(join(generatedDir, 'userPosts.ts'))).toBe(true);
      expect(existsSync(join(configDir, 'userPosts.ts'))).toBe(true);

      // Snapshot the handler file
      const handlersContent = readFileSync(join(generatedDir, 'userPosts.ts'), 'utf-8');
      expect(handlersContent).toMatchSnapshot('nested-resources-handlers');

      // Snapshot the config file
      const configContent = readFileSync(join(configDir, 'userPosts.ts'), 'utf-8');
      expect(configContent).toMatchSnapshot('nested-resources-config');
    });
  });

  describe('No Response Schema', () => {
    it('generates handler for endpoint with no response schema', () => {
      runGenerator('no-response-schema', TEST_DIR);

      const generatedDir = join(TEST_DIR, 'src/mocks/generated');

      // Verify handler file exists
      expect(existsSync(join(generatedDir, 'health.ts'))).toBe(true);

      // Snapshot the handler file
      const handlersContent = readFileSync(join(generatedDir, 'health.ts'), 'utf-8');
      expect(handlersContent).toMatchSnapshot('no-response-schema-handlers');

      // Schemas file might be generated as empty - snapshot if exists
      if (existsSync(join(generatedDir, 'schemas.ts'))) {
        const schemasContent = readFileSync(join(generatedDir, 'schemas.ts'), 'utf-8');
        expect(schemasContent).toMatchSnapshot('no-response-schema-schemas');
      }
    });
  });

  describe('Schema References and Enums', () => {
    it('generates factories with proper enum and $ref handling', () => {
      runGenerator('refs-and-enums', TEST_DIR);

      const configDir = join(TEST_DIR, 'src/mocks/config');

      // Verify config file exists
      expect(existsSync(join(configDir, 'factories.ts'))).toBe(true);

      // Snapshot the config file to verify enum and $ref handling
      const configContent = readFileSync(join(configDir, 'factories.ts'), 'utf-8');
      expect(configContent).toMatchSnapshot('refs-and-enums-config');

      // Verify the generated factory has:
      // - status: 'draft' (enum $ref - uses first value directly)
      // - author: createAuthor({}, i) ($ref to object)
      // - tags: [createTag({}, i)] (array of $refs to objects)
      // - priority: 'low' (inline enum)
      expect(configContent).toContain("status: 'draft'");
      expect(configContent).toContain('author: createAuthor({}, i)');
      expect(configContent).toContain('tags: [createTag({}, i)]');
      expect(configContent).toContain("priority: 'low'");
    });
  });

  describe('Config Loading', () => {
    it('should load TypeScript config file', async () => {
      const configPath = join(TEST_DIR, 'test.config.ts');
      writeFileSync(
        configPath,
        `export default {
  openApiPath: './openapi.json',
  tsTypesPath: './types.ts',
};`,
      );

      const { loadConfig } = await import('../config/loader.js');
      const config = await loadConfig(configPath);

      expect(config.openApiPath).toBe('./openapi.json');
      expect(config.tsTypesPath).toBe('./types.ts');
    });

    it('should load JavaScript config file', async () => {
      const configPath = join(TEST_DIR, 'test.config.js');
      writeFileSync(
        configPath,
        `export default {
  openApiPath: './openapi.json',
  tsTypesPath: './types.ts',
};`,
      );

      const { loadConfig } = await import('../config/loader.js');
      const config = await loadConfig(configPath);

      expect(config.openApiPath).toBe('./openapi.json');
      expect(config.tsTypesPath).toBe('./types.ts');
    });

    it('should merge CLI overrides with file config', async () => {
      const configPath = join(TEST_DIR, 'test.config.ts');
      writeFileSync(
        configPath,
        `export default {
  openApiPath: './openapi.json',
  tsTypesPath: './types.ts',
  clean: false,
};`,
      );

      const { loadConfig } = await import('../config/loader.js');
      const config = await loadConfig(configPath, { clean: true, force: true });

      expect(config.clean).toBe(true);
      expect(config.force).toBe(true);
      expect(config.openApiPath).toBe('./openapi.json');
    });

    it('should throw error for missing config file', async () => {
      const { loadConfig } = await import('../config/loader.js');

      await expect(loadConfig(join(TEST_DIR, 'missing.config.ts'))).rejects.toThrow(
        'Config file not found',
      );
    });
  });

  describe('End-to-End Generation', () => {
    it('should generate handlers from OpenAPI spec', () => {
      // Create minimal OpenAPI spec
      const openApiPath = join(TEST_DIR, 'openapi.json');
      writeFileSync(
        openApiPath,
        JSON.stringify({
          components: {
            schemas: {
              Post: {
                properties: {
                  body: { type: 'string' },
                  id: { type: 'number' },
                  title: { type: 'string' },
                },
                required: ['id', 'title', 'body'],
                type: 'object',
              },
            },
          },
          info: { title: 'Test API', version: '1.0.0' },
          openapi: '3.0.0',
          paths: {
            '/posts': {
              get: {
                operationId: 'getPosts',
                responses: {
                  '200': {
                    content: {
                      'application/json': {
                        schema: {
                          items: { $ref: '#/components/schemas/Post' },
                          type: 'array',
                        },
                      },
                    },
                    description: 'Success',
                  },
                },
              },
              post: {
                operationId: 'createPost',
                requestBody: {
                  content: {
                    'application/json': {
                      schema: { $ref: '#/components/schemas/Post' },
                    },
                  },
                },
                responses: {
                  '201': {
                    content: {
                      'application/json': {
                        schema: { $ref: '#/components/schemas/Post' },
                      },
                    },
                    description: 'Created',
                  },
                },
              },
            },
          },
        }),
      );

      // Create minimal types file
      const typesPath = join(TEST_DIR, 'types.ts');
      writeFileSync(
        typesPath,
        `export interface Post {
  id: number;
  title: string;
  body: string;
}`,
      );

      // Create config file
      const configPath = join(TEST_DIR, 'test.config.ts');
      writeFileSync(
        configPath,
        `export default {
  openApiPath: '${openApiPath}',
  tsTypesPath: '${typesPath}',
  clean: true,
  force: true,
};`,
      );

      // Run generator (build first if needed)
      const generatorDir = resolve(__dirname, '../..');
      const distExists = existsSync(join(generatorDir, 'dist'));

      if (!distExists) {
        execSync('npm run build', { cwd: generatorDir, stdio: 'inherit' });
      }

      // Run the generator with the test config
      try {
        execSync(`node ${join(generatorDir, 'dist/index.js')} --config ${configPath}`, {
          cwd: TEST_DIR,
          encoding: 'utf-8',
          stdio: 'pipe',
        });
      } catch (error) {
        logGeneratorError(error);
        throw error;
      }

      // Verify generated files exist (generator creates in src/mocks/)
      const generatedDir = join(TEST_DIR, 'src/mocks/generated');
      expect(existsSync(join(generatedDir, 'handlers.ts'))).toBe(true);
      expect(existsSync(join(generatedDir, 'schemas.ts'))).toBe(true);
      expect(existsSync(join(generatedDir, 'posts.ts'))).toBe(true);

      const configDir = join(TEST_DIR, 'src/mocks/config');
      expect(existsSync(join(configDir, 'posts.ts'))).toBe(true);

      // Verify handler file contains expected content
      const handlerContent = readFileSync(join(generatedDir, 'posts.ts'), 'utf-8');
      expect(handlerContent).toContain('export const getPostsHandler');
      expect(handlerContent).toContain('export const postPostsHandler');
      expect(handlerContent).toContain('http.get');
      expect(handlerContent).toContain('http.post');
    });

    it('should handle nested resources', () => {
      // Create OpenAPI spec with nested resources
      const openApiPath = join(TEST_DIR, 'openapi.json');
      writeFileSync(
        openApiPath,
        JSON.stringify({
          components: {
            schemas: {
              Comment: {
                properties: {
                  id: { type: 'number' },
                  postId: { type: 'number' },
                  text: { type: 'string' },
                },
                required: ['id', 'postId', 'text'],
                type: 'object',
              },
            },
          },
          info: { title: 'Test API', version: '1.0.0' },
          openapi: '3.0.0',
          paths: {
            '/posts/{id}/comments': {
              get: {
                operationId: 'getPostComments',
                parameters: [
                  { in: 'path', name: 'id', required: true, schema: { type: 'number' } },
                ],
                responses: {
                  '200': {
                    content: {
                      'application/json': {
                        schema: {
                          items: { $ref: '#/components/schemas/Comment' },
                          type: 'array',
                        },
                      },
                    },
                    description: 'Success',
                  },
                },
              },
            },
          },
        }),
      );

      // Create minimal types file
      const typesPath = join(TEST_DIR, 'types.ts');
      writeFileSync(
        typesPath,
        `export interface Comment {
  id: number;
  postId: number;
  text: string;
}`,
      );

      // Create config file
      const configPath = join(TEST_DIR, 'test.config.ts');
      writeFileSync(
        configPath,
        `export default {
  openApiPath: '${openApiPath}',
  tsTypesPath: '${typesPath}',
  clean: true,
  force: true,
};`,
      );

      // Run generator
      const generatorDir = resolve(__dirname, '../..');
      try {
        execSync(`node ${join(generatorDir, 'dist/index.js')} --config ${configPath}`, {
          cwd: TEST_DIR,
          encoding: 'utf-8',
          stdio: 'pipe',
        });
      } catch (error) {
        logGeneratorError(error);
        throw error;
      }

      // Verify nested resource file was created (generator creates in src/mocks/)
      const generatedDir = join(TEST_DIR, 'src/mocks/generated');
      expect(existsSync(join(generatedDir, 'postComments.ts'))).toBe(true);

      // Verify handler file contains path parameters
      const handlerContent = readFileSync(join(generatedDir, 'postComments.ts'), 'utf-8');
      expect(handlerContent).toContain('mapToQueryCondition');
      expect(handlerContent).toContain('params');
    });

    it('should generate collection-backed delete handlers for nested delete-only resources', () => {
      const openApiPath = join(TEST_DIR, 'openapi.json');
      writeFileSync(
        openApiPath,
        JSON.stringify({
          components: {
            schemas: {
              comment: {
                properties: {
                  id: { type: 'string' },
                  postId: { type: 'string' },
                  text: { type: 'string' },
                },
                required: ['id', 'postId', 'text'],
                type: 'object',
              },
            },
          },
          info: { title: 'Test API', version: '1.0.0' },
          openapi: '3.0.0',
          paths: {
            '/posts/{id}/comments': {
              delete: {
                operationId: 'DeletePostComments',
                parameters: [
                  { in: 'path', name: 'id', required: true, schema: { type: 'string' } },
                ],
                responses: {
                  '204': {
                    description: 'Deleted',
                  },
                },
              },
            },
          },
        }),
      );

      const typesPath = join(TEST_DIR, 'types.ts');
      writeFileSync(
        typesPath,
        `export interface Comment {
  id: string;
  postId: string;
  text: string;
}`,
      );

      const configPath = join(TEST_DIR, 'test.config.ts');
      writeFileSync(
        configPath,
        `export default {
  openApiPath: '${openApiPath}',
  tsTypesPath: '${typesPath}',
  clean: true,
  force: true,
};`,
      );

      const generatorDir = resolve(__dirname, '../..');
      execSync(`node ${join(generatorDir, 'dist/index.js')} --config ${configPath}`, {
        cwd: TEST_DIR,
        encoding: 'utf-8',
        stdio: 'pipe',
      });

      const generatedDir = join(TEST_DIR, 'src/mocks/generated');
      const configDir = join(TEST_DIR, 'src/mocks/config');
      const handlerContent = readFileSync(join(generatedDir, 'postComments.ts'), 'utf-8');
      const configContent = readFileSync(join(configDir, 'postComments.ts'), 'utf-8');

      expect(handlerContent).toContain("import { Collection } from '@msw/data';");
      expect(handlerContent).toContain(
        "import { mapToQueryCondition } from '../config/postComments.ts';",
      );
      expect(handlerContent).toContain(
        "import { commentSchema, seedComment } from '../config/postComments.seed.ts';",
      );
      expect(handlerContent).toContain(
        'await commentCollection.deleteMany((q) => q.where(mapToQueryCondition(params)));',
      );
      expect(handlerContent).toContain('async ({ params }) =>');
      expect(configContent).toContain(
        'export function mapToQueryCondition(params: PathParams): Condition<CommentCollectionItem>',
      );
    });
  });

  describe('File Preservation', () => {
    it('keeps custom code and adds what is missing to existing config files', () => {
      const configDir = join(TEST_DIR, 'src/mocks/config');
      mkdirSync(configDir, { recursive: true });
      writeFileSync(
        join(configDir, 'posts.ts'),
        `export function mapToCollectionItem() {
  return 'custom';
}
`,
      );
      writeFileSync(
        join(configDir, 'factories.ts'),
        `export function createMyHelper() {
  return 'helper';
}
`,
      );
      const configPath = join(TEST_DIR, 'test.config.ts');
      writeFileSync(
        configPath,
        `export default {
  openApiPath: '${join(FIXTURES_DIR, 'complete-crud-openapi.json')}',
  tsTypesPath: '${join(FIXTURES_DIR, 'complete-crud-types.ts')}',
};`,
      );
      const generator = join(__dirname, '../../dist/index.js');
      const generate = () =>
        execSync(`node ${generator} --config ${configPath}`, { cwd: TEST_DIR, stdio: 'pipe' });

      generate();
      const posts = readFileSync(join(configDir, 'posts.ts'), 'utf-8');
      const seed = readFileSync(join(configDir, 'posts.seed.ts'), 'utf-8');

      expect(posts).toContain("return 'custom';");
      expect(posts.match(/function mapToCollectionItem/g)).toHaveLength(1);
      expect(seed).toContain("import { createSchema } from '../generated/schemas.ts';");
      expect(seed).toContain('export const postSchema = createSchema<PostCollectionItem>();');
      expect(seed).toContain('export function seedPost(i: number): PostCollectionItem');
      expect(readFileSync(join(configDir, 'factories.ts'), 'utf-8')).toContain('createMyHelper');

      generate();

      expect(readFileSync(join(configDir, 'posts.ts'), 'utf-8')).toBe(posts);
      expect(readFileSync(join(configDir, 'posts.seed.ts'), 'utf-8')).toBe(seed);
    });

    it('moves the seed declarations of an older config file to the seed file', () => {
      const configDir = join(TEST_DIR, 'src/mocks/config');
      mkdirSync(configDir, { recursive: true });
      writeFileSync(
        join(configDir, 'posts.ts'),
        `import { createSchema } from '../generated/schemas.ts';
import { Status, type Post } from '../api.ts';
import { createPost } from './factories.ts';

export function mapToCollectionItem(body: Post): PostCollectionItem {
  return createPost(body);
}

export const countSeeds = () => [seedPost(0)].length;

// Only the seed function uses this
const owners = ['me'];

// Private fields
export type PostCollectionItem = Post & { ownerId: string };

export const postSchema = createSchema<PostCollectionItem>();

export function seedPost(i: number): PostCollectionItem {
  return { ...createPost({ status: Status.Draft }, i), ownerId: owners[0] };
}
`,
      );
      const configPath = join(TEST_DIR, 'test.config.ts');
      writeFileSync(
        configPath,
        `export default {
  openApiPath: '${join(FIXTURES_DIR, 'complete-crud-openapi.json')}',
  tsTypesPath: '${join(FIXTURES_DIR, 'complete-crud-types.ts')}',
};`,
      );

      execSync(`node ${join(__dirname, '../../dist/index.js')} --config ${configPath}`, {
        cwd: TEST_DIR,
        stdio: 'pipe',
      });

      expect(readFileSync(join(configDir, 'posts.seed.ts'), 'utf-8')).toBe(
        `import { createSchema } from '../generated/schemas.ts';
import { Status, type Post } from '../api.ts';
import { createPost } from './factories.ts';

// Only the seed function uses this
const owners = ['me'];

// Private fields
export type PostCollectionItem = Post & { ownerId: string };

export const postSchema = createSchema<PostCollectionItem>();

export function seedPost(i: number): PostCollectionItem {
  return { ...createPost({ status: Status.Draft }, i), ownerId: owners[0] };
}
`,
      );
      const posts = readFileSync(join(configDir, 'posts.ts'), 'utf-8');
      expect(posts).toContain(
        "import { type PostCollectionItem, seedPost } from './posts.seed.ts';",
      );
      expect(posts).toContain("import type { Post } from '../api.ts';");
      expect(posts).toContain("import { createPost } from './factories.ts';");
      expect(posts).not.toContain('createSchema');
      expect(posts).not.toContain('function seedPost');
    });
  });

  describe('Post Hooks', () => {
    it('fails when a hook fails, after running the other hooks', async () => {
      const marker = join(TEST_DIR, 'ran');

      await expect(runPostHooks(['exit 1', `touch "${marker}"`])).rejects.toThrow('exit 1');
      expect(existsSync(marker)).toBe(true);
    });
  });
});
