// Sign in with Google. The apps and the web page both send Google's signed token here.
//   POST { idToken, nonce? }   nonce is the plain value; the token carries its SHA-256 (the web sends one)
const crypto = require('crypto');
const { signInAppleUser, verifyIdentityToken } = require('./apple');

// Public ids of the shared sign-in project: the web client, then the iPhone and Mac one. Not secrets.
const CLIENTS = [
  '337798947774-he7noqsqk3epo00ic06ibpom75p3tr3h.apps.googleusercontent.com',
  '337798947774-5r4r4ac0f7l10ctimfcig7v8t38ddq4d.apps.googleusercontent.com'
];

let cache = { keys: null, at: 0 };
async function getKeys(force) {
  if (!force && cache.keys && Date.now() - cache.at < 3600_000) return cache.keys;
  const res = await fetch('https://www.googleapis.com/oauth2/v3/certs');
  if (!res.ok) throw new Error(`google_jwks_http_${res.status}`);
  cache = { keys: (await res.json()).keys, at: Date.now() };
  return cache.keys;
}

async function verify(token) {
  const rules = { audience: CLIENTS, issuer: ['https://accounts.google.com', 'accounts.google.com'] };
  try {
    return verifyIdentityToken(token, { ...rules, jwks: await getKeys() });
  } catch (err) {
    if (err.code !== 'unknown_kid') throw err;   // Google rotates its keys
    return verifyIdentityToken(token, { ...rules, jwks: await getKeys(true) });
  }
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { idToken, nonce } = req.body || {};
  if (typeof idToken !== 'string' || !idToken) return res.status(400).json({ error: 'idToken is required' });

  let payload;
  try {
    payload = await verify(idToken);
    // A token made with a nonce only counts with that nonce.
    if (payload.nonce && payload.nonce !== crypto.createHash('sha256').update(String(nonce || '')).digest('hex')) throw new Error('nonce');
    // The account is found by its email, so Google has to have checked it.
    if (!payload.email || payload.email_verified !== true) throw new Error('email_not_verified');
  } catch (err) {
    console.error('[GOOGLE AUTH] token refused:', err.message);
    return res.status(401).json({ error: 'Google sign-in did not work. Try again.' });
  }

  try {
    const account = await signInAppleUser(res, {
      email: payload.email,
      fullName: { givenName: payload.given_name, familyName: payload.family_name }
    });
    if (!account) return res.status(500).json({ error: 'Could not create account' });
    return res.status(200).json(account);
  } catch (err) {
    console.error('[GOOGLE AUTH]', err.message);
    return res.status(500).json({ error: 'Google sign-in failed' });
  }
};
