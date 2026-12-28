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
    globalThis.__env = { BUILDS: { get: async () => JSON.stringify({ title: 'T', html: '<!doctype html>' }) } };
    expect(await get('abcdefghij_-')).toEqual({ status: 200, body: { title: 'T', html: '<!doctype html>' } });
  });
  it('refuses a key it would not have made', async () => {
    globalThis.__env = { BUILDS: { get: async () => { throw new Error('should not be read'); } } };
    expect((await get('../secret')).status).toBe(404);
  });
});
