import { describe, it, expect } from 'vitest';
import { onRequest } from '../functions/_middleware.js';

const run = url => onRequest({ request: new Request(url), next: () => new Response('served') });

describe('old hosts', () => {
  it('forwards pages to flint and keeps the path', () => {
    const res = run('https://melete.jaybulb.com/app?x=1');
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('https://flint.jaybulb.com/app?x=1');
  });
  it('keeps the API for installed apps', async () => {
    expect(await run('https://thinkpond.jaybulb.com/api/posts').text()).toBe('served');
  });
  it('serves a self-removing service worker', async () => {
    expect(await run('https://melete.jaybulb.com/sw.js').text()).toContain('unregister');
  });
  it('leaves flint alone', async () => {
    expect(await run('https://flint.jaybulb.com/').text()).toBe('served');
  });
});
