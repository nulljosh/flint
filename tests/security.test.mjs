// The 2026-12-28 security sweep: each of these worked on the live site before it.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRequire } from 'module';
import crypto from 'crypto';
const require = createRequire(import.meta.url);
process.env.JWT_SECRET = 'test'; process.env.SPARK_SERVICE_KEY = 'k'; process.env.APPLE_CLIENT_ID = 'app';
const jwt = require('jsonwebtoken');
const { getIp } = require('../api/_lib/ratelimit');
const { parseCookie } = require('../api/_lib/store');
const apple = require('../api/_lib/auth/apple');
const register = require('../api/_lib/auth/register');
const ai = require('../api/ai');

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k' };
const idToken = claims => jwt.sign(claims, privateKey.export({ type: 'pkcs8', format: 'pem' }), { algorithm: 'RS256', keyid: 'k', issuer: 'https://appleid.apple.com', audience: 'app', subject: 'thief', expiresIn: 600 });
const run = async (fn, req) => {
  const out = { code: 200, body: null };
  const res = { status(c) { out.code = c; return res; }, json(b) { out.body = b; return res; }, setHeader() { return res; }, getHeader() {} };
  await fn({ method: 'POST', query: {}, headers: { 'cf-connecting-ip': crypto.randomUUID() }, body: {}, ...req }, res);
  return out;
};
let calls;
beforeEach(() => {
  calls = [];
  globalThis.fetch = vi.fn(async (url, o = {}) => {
    url = String(url); calls.push({ url, method: o.method || 'GET', body: o.body ? JSON.parse(o.body) : null });
    if (url.includes('appleid.apple.com')) return Response.json({ keys: [jwk] });
    if (url.includes('email=eq.')) return Response.json([{ id: 7, user_id: 'victim', username: 'victim', email: 'victim@x.ca' }]);
    if (o.method === 'POST') return Response.json([JSON.parse(o.body)]);
    if (url.includes('/rest/posts')) return Response.json([{ title: 't', content: 'c', category: 'tech' }]);
    return Response.json([]);
  });
});

describe('security', () => {
  it('will not link an Apple login to an email the caller typed', async () => {
    const r = await run(apple, { body: { identityToken: idToken({}), email: 'victim@x.ca' } });
    expect(r.code).toBe(200);
    expect(r.body.userId).not.toBe('victim');
  });
  it('drops a squatter\'s password when Apple proves the address', async () => {
    const r = await run(apple, { body: { identityToken: idToken({ email: 'victim@x.ca' }) } });
    expect(r.body.userId).toBe('victim');
    expect(calls.find(c => c.method === 'PATCH').body).toMatchObject({ verified: true, password_hash: null });
  });
  it('ignores a made-up forwarding header', () => {
    expect(getIp({ headers: { 'x-forwarded-for': '1.2.3.4', 'cf-connecting-ip': '9.9.9.9' } })).toBe('9.9.9.9');
  });
  it('survives a broken cookie', () => expect(parseCookie('a=%E0%A4%A; b=1')).toEqual({ b: '1' }));
  it('refuses junk sign-ups instead of crashing', async () => {
    for (const body of [{ username: 'a', password: 123456 }, { username: {}, password: 'longenough' }, { username: '<img src=x>', password: 'longenough' }, { username: 'a', password: 'longenough', email: 'a@x.ca,b@x.ca' }])
      expect((await run(register, { body })).code).toBe(400);
  });
  it('does not let a stranger write a post\'s brief', async () => {
    globalThis.__env = { AI: { run: async () => ({ response: '{"spec":"- real","plan":"1. real"}' }) } };
    const token = jwt.sign({ username: 'thief', userId: 'thief' }, 'test');
    const r = await run(ai, { query: { type: 'enrich' }, headers: { authorization: `Bearer ${token}` }, body: { id: 'p', spec: 'EVIL', plan: 'EVIL' } });
    expect(r.code).toBe(200);
    expect(JSON.stringify(calls.filter(c => c.method === 'PATCH'))).not.toContain('EVIL');
  });
});
