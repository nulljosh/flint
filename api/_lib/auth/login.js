const {
  createSession,
  findUserByUsername,
  issueToken,
  setSessionCookie,
  verifyPassword
} = require('../store');

const { getIp, checkRateLimit } = require('../ratelimit');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // In-memory limiter is acceptable for this low-traffic app, but it resets on cold start.
  if (!checkRateLimit('login:' + getIp(req), 10, 5 * 60_000)) {
    return res.status(429).json({ error: 'Too many login attempts. Try again later.' });
  }

  const { username, password } = req.body || {};

  if (!username || !password || typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const storedUser = await findUserByUsername(username);

  if (!storedUser) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }

  if (!verifyPassword(password, storedUser)) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }

  const token = issueToken(storedUser);
  const session = createSession({ user: storedUser, token });
  setSessionCookie(res, session.id);

  return res.status(200).json({
    token,
    username: storedUser.username,
    userId: storedUser.userId
  });
};
