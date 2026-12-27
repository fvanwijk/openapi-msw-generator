import { execFileSync } from 'child_process';
import { appendFileSync, mkdirSync, rmSync, writeFileSync } from 'fs';
import { createRequire } from 'module';
import { join, resolve } from 'path';

import { setupServer } from 'msw/node';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const TEST_DIR = resolve(__dirname, '../../test-output-behaviour');
const FIXTURES_DIR = resolve(__dirname, './fixtures');
const HANDLERS = join(TEST_DIR, 'src/mocks/generated/handlers.ts');
const CONFIG = join(TEST_DIR, 'src/mocks/config/posts.ts');

const server = setupServer();

async function send(method: string, path: string, body?: object) {
  const response = await fetch(`http://localhost${path}`, {
    body: body && JSON.stringify(body),
    method,
  });
  const text = await response.text();
  return { body: text ? JSON.parse(text) : undefined, status: response.status };
}

describe('generated code', () => {
  beforeAll(async () => {
    rmSync(TEST_DIR, { force: true, recursive: true });
    mkdirSync(TEST_DIR, { recursive: true });
    writeFileSync(
      join(TEST_DIR, 'config.mjs'),
      `export default {
  globalDelay: false,
  openApiPath: '${join(FIXTURES_DIR, 'behaviour-openapi.json')}',
  tsTypesPath: '${join(FIXTURES_DIR, 'behaviour-types.ts')}',
};`,
    );
    execFileSync('node', [resolve(__dirname, '../../dist/index.js'), '--config', 'config.mjs'], {
      cwd: TEST_DIR,
    });
    // Custom code in a config file can use the collection, which must not cause an import cycle
    appendFileSync(
      CONFIG,
      `
import { postCollection } from '../generated/posts.ts';
export const countPosts = () => postCollection.count();
`,
    );

    const { handlers } = await import(HANDLERS);
    server.use(...handlers);
    server.listen({ onUnhandledFrame: 'error' });
  });

  afterAll(() => {
    server.close();
    rmSync(TEST_DIR, { force: true, recursive: true });
  });

  it('type-checks', () => {
    const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
    const options =
      '--noEmit --strict --skipLibCheck --target es2022 --module esnext --moduleResolution bundler --allowImportingTsExtensions --lib es2022,dom';
    let errors = '';
    try {
      execFileSync('node', [tsc, ...options.split(' '), HANDLERS], { encoding: 'utf-8' });
    } catch (error) {
      errors = (error as { stdout: string }).stdout;
    }

    expect(errors).toBe('');
  }, 30_000);

  it('merges a PATCH into the item', async () => {
    const { body: before } = await send('GET', '/posts/2');

    await send('PATCH', '/posts/2', { title: 'patched' });

    expect((await send('GET', '/posts/2')).body).toEqual({ ...before, title: 'patched' });
  });

  it('keeps the item findable after a PUT without its id', async () => {
    await send('PUT', '/posts/3', { title: 'replaced' });

    expect((await send('GET', '/posts/3')).body).toMatchObject({ id: '3', title: 'replaced' });
  });

  it('scopes nested collections to their parent', async () => {
    const comments = async (postId: number) =>
      (await send('GET', `/posts/${postId}/comments`)).body as unknown[];

    expect(await comments(1)).toHaveLength(3);
    expect(await comments(2)).toHaveLength(0);

    await send('POST', '/posts/2/comments', { text: 'new' });
    expect(await comments(2)).toHaveLength(1);

    await send('DELETE', '/posts/1/comments');
    expect(await comments(1)).toHaveLength(0);
    expect(await comments(2)).toHaveLength(1);
  });

  it('does not let a path param catch a static path', async () => {
    expect((await send('GET', '/posts/special')).status).toBe(200);
    expect((await send('GET', '/posts/unknown')).status).toBe(404);
  });

  it('can load a config that imports its collection before the handlers', async () => {
    vi.resetModules();

    expect((await import(CONFIG)).countPosts()).toBe(3);
  });
});
