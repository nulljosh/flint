// ponytail: one function for all auth routes — Vercel Hobby caps deployments at 12 fns
const handlers = {
  apple: require('./_lib/auth/apple'),
  'apple-web': require('./_lib/auth/apple-web'),
  'delete-account': require('./_lib/auth/delete-account'),
  github: require('./_lib/auth/github'),
  'github-callback': require('./_lib/auth/github-callback'),
  google: require('./_lib/auth/google'),
  login: require('./_lib/auth/login'),
  // The page cannot reach the HttpOnly cookie, so the server has to clear it.
  logout: (req, res) => {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    res.setHeader('Set-Cookie', 'spark_session=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax');
    return res.status(200).json({ ok: true });
  },
  'password-reset': require('./_lib/auth/password-reset'),
  register: require('./_lib/auth/register'),
  'verify-email': require('./_lib/auth/verify-email')
};

module.exports = async function handler(req, res) {
  // Path segment wins over ?action=. /api/auth/password-reset?action=forgot has TWO
  // actions in it: the route ("password-reset") and the sub-action the handler reads
  // ("forgot"). Reading query.action first picked "forgot" here and 404'd, so the
  // Pages route must not inject action into req.query either — see functions/api/[[route]].js.
  // /api/auth?action=login (no path segment) still resolves via the fallback.
  const action = (req.url.match(/^\/api\/auth\/([\w-]+)/) || [])[1] || (req.query || {}).action;
  const fn = handlers[action];
  if (!fn) return res.status(404).json({ error: 'Not found' });
  return fn(req, res);
};
