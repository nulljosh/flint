import { describe, it, expect, afterEach } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ai = require('../api/ai.js');

const get = async k => {
  let status, body;
  const res = { status(s) { status = s; return res; }, json(b) { body = b; }, setHeader() {} };
  await ai({ method: 'GET', headers: {}, query: { type: 'app', k } }, res);
  return { status, body };
};

describe('share links', () => {
  afterEach(() => { delete globalThis.__env; });
  it('opens a kept build without signing in', async () => {
    globalThis.__env = { BUILDS: { get: async () => JSON.stringify({ title: 'T', html: '<!doctype html>', by: 'user-ana' }) } };
    const { status, body } = await get('abcdefghij_-');
    expect(status).toBe(200);
    expect(body.title).toBe('T');
    expect(body.by).toBeUndefined();
    // Served with the no-network guard, whatever was stored.
    expect(body.html).toMatch(/^<!doctype html><meta data-flint-guard /);
  });
  it('refuses a key it would not have made', async () => {
    globalThis.__env = { BUILDS: { get: async () => { throw new Error('should not be read'); } } };
    expect((await get('../secret')).status).toBe(404);
  });
});
