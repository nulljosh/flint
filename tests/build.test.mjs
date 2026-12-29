import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const ai = require('../api/ai.js');

// Minimal (req, res) doubles matching the shape functions/_adapter.js builds.
function mkRes() {
  const state = { status: 0, body: null };
  const res = {
    status(code) { state.status = code; return res; },
    json(body) { state.body = body; return res; },
    send(body) { state.body = body; return res; },
    setHeader() { return res; }
  };
  return { res, state };
}

const mkReq = (auth, body) => ({
  method: 'POST',
  headers: auth ? { authorization: auth } : {},
  query: { type: 'build' },
  body: body || {}
});

describe('build writes a working page for an idea', () => {
  const { issueToken } = require('../api/_lib/store.js');
  const realFetch = globalThis.fetch;
  const realKey = process.env.SPARK_SERVICE_KEY;
  let reply, rows, prompt, ip = 0;
  beforeEach(() => {
    process.env.SPARK_SERVICE_KEY = 'svc';
    rows = [{ title: 'Hive log', content: 'Pain. Fix.', enrichment_spec: '- One big button' }];
    reply = 'Here you go:\n```html\n<!doctype html><html><body>Hive</body></html>\n```';
    globalThis.__env = { AI: { run: async (_, { messages }) => { prompt = messages[0].content; return { response: reply }; } } };
    globalThis.fetch = async () => Response.json(rows);
  });
  afterEach(() => {
    globalThis.fetch = realFetch;
    delete globalThis.__env;
    if (realKey === undefined) delete process.env.SPARK_SERVICE_KEY; else process.env.SPARK_SERVICE_KEY = realKey;
  });
  const build = async (from = 'ip-' + ip++, signedIn = true) => {
    const { res, state } = mkRes();
    const headers = { 'cf-connecting-ip': from };
    if (signedIn) headers.authorization = 'Bearer ' + issueToken({ username: 'ana', userId: 'user-ana' });
    await ai({ method: 'POST', headers, query: { type: 'build' }, body: { id: 'post-1' } }, res);
    return state;
  };

  it('returns only the page, built from the idea and its spec', async () => {
    const state = await build();
    expect(state.status).toBe(200);
    expect(state.body.html).toMatch(/^<!doctype html><meta data-flint-guard [^>]*default-src 'none'/);
    expect(state.body.html.replace(/<meta data-flint-guard[^>]*>/, '')).toBe('<!doctype html><html><body>Hive</body></html>');
    expect(prompt).toContain('Hive log');
    expect(prompt).toContain('One big button');
  });
  it('needs a signed-in person', async () => {
    expect((await build(undefined, false)).status).toBe(401);
  });
  it('puts the link on the post for the cron worker, and never over one already there', async () => {
    process.env.SPARK_DAEMON_SECRET = 'test-secret';
    const saved = [];
    globalThis.__env.BUILDS = { put: async () => {} };
    globalThis.fetch = async (_, o = {}) => {
      if (o.method === 'PATCH') saved.push(JSON.parse(o.body).linked_repo);
      return Response.json(rows);
    };
    const scheduled = async () => {
      const { res, state } = mkRes();
      await ai(mkReq('Bearer test-secret', { id: 'post-1' }), res);
      return state;
    };
    const state = await scheduled();
    expect(state.status).toBe(200);
    expect(saved).toHaveLength(1);
    expect(saved[0].endsWith('/try?k=' + state.body.share)).toBe(true);
    rows[0].linked_repo = 'https://example.com/mine';
    expect((await scheduled()).status).toBe(200);
    expect((await build()).status).toBe(200);
    expect(saved).toHaveLength(1);
  });
  it('leaves the post alone when a person builds it', async () => {
    const methods = [];
    globalThis.__env.BUILDS = { put: async () => {} };
    globalThis.fetch = async (_, o = {}) => { methods.push(o.method); return Response.json(rows); };
    expect((await build()).body.share).toBeTruthy();
    expect(methods).not.toContain('PATCH');
  });
  it('refuses a page that was cut off', async () => {
    reply = '<!doctype html><html><body><script>let a =';
    expect((await build()).status).toBe(422);
  });
  it('says so when the idea is gone', async () => {
    rows = [];
    expect((await build()).status).toBe(404);
  });
  it('stops at two a minute', async () => {
    await build('busy');
    await build('busy');
    expect((await build('busy')).status).toBe(429);
  });

  describe('change it', () => {
    const KEY = 'abcdefghij_-';
    let store, patched;
    beforeEach(() => {
      store = { [KEY]: JSON.stringify({ title: 'Hive log', html: '<!doctype html><html><body>Old hive</body></html>', root: 'firstversion', by: 'user-ana' }) };
      patched = [];
      globalThis.__env.BUILDS = { get: async k => store[k] ?? null, put: async (k, v) => { store[k] = v; } };
      globalThis.fetch = async (_, o = {}) => { if (o.method === 'PATCH') patched.push(JSON.parse(o.body).linked_repo); return Response.json(rows); };
    });
    const change = async body => {
      const { res, state } = mkRes();
      const headers = { 'cf-connecting-ip': 'ip-' + ip++, authorization: 'Bearer ' + issueToken({ username: 'ana', userId: 'user-ana' }) };
      await ai({ method: 'POST', headers, query: { type: 'build' }, body: { id: 'post-1', ...body } }, res);
      return state;
    };
    it('edits the stored page and keeps its data slot', async () => {
      const state = await change({ from: KEY, change: 'Make it blue' });
      expect(state.status).toBe(200);
      expect(prompt).toContain('Old hive');
      expect(prompt).toContain('Make it blue');
      expect(JSON.parse(store[state.body.share]).root).toBe('firstversion');
      expect(state.body.root).toBe('firstversion');
      expect(patched).toEqual([]);
    });
    it('never hands a stranger\'s change the original data slot', async () => {
      store[KEY] = store[KEY].replace('user-ana', 'user-bo');
      const state = await change({ from: KEY, change: 'Make it blue' });
      expect(state.body.root).toBe(state.body.share);
    });
    it('refuses an app it never made, and an empty or huge change', async () => {
      expect((await change({ from: 'nope', change: 'x' })).status).toBe(404);
      expect((await change({ from: 'zzzzzzzzzzzz', change: 'x' })).status).toBe(404);
      expect((await change({ from: KEY, change: ' ' })).status).toBe(400);
      expect((await change({ from: KEY, change: 'x'.repeat(501) })).status).toBe(400);
    });
    it('puts the app on the card when the author builds it, but never over their own link', async () => {
      rows[0].author_user_id = 'user-ana';
      const first = await build();
      expect(patched).toHaveLength(1);
      rows[0].linked_repo = patched[0];
      await change({ from: first.body.share, change: 'Make it blue' });
      expect(patched).toHaveLength(2);
      rows[0].linked_repo = 'https://github.com/ana/hive';
      await build();
      expect(patched).toHaveLength(2);
    });
    it('puts the guard first even when a doctype hides later in the page', async () => {
      reply = '<html><body><script>const s = "<!doctype html>"</script></body></html>';
      expect((await build()).body.html).toMatch(/^<meta data-flint-guard /);
    });
    it('gives a page the kit once, and never shows it to the model', async () => {
      reply = '<!doctype html><html><body><script>kept().then(d => keep(d))</script></body></html>';
      const first = await build();
      expect(first.body.html.split('data-flint-kit').length).toBe(2);
      const second = await change({ from: first.body.share, change: 'Make it blue' });
      expect(prompt).not.toContain('data-flint-');
      expect(second.body.html.split('data-flint-kit').length).toBe(2);
      expect(second.body.html.split('data-flint-guard').length).toBe(2);
    });
  });
});
