// Unified AI handler — enrich, idea-base, notes
// Routes by ?type= to stay under Vercel Hobby 12-function limit.
const { sparkRequest } = require('./_lib/spark');
const { parseToken, IDEA_LICENSE } = require('./posts');
const { getIp, checkRateLimit } = require('./_lib/ratelimit');
const { seedFor } = require('./_lib/seeds');
const { isPro, BRAINSTORMS } = require('./_lib/pro');
const { withKit, withoutKit } = require('./_lib/kit');

// --- gemma ---

// Cloudflare Workers AI -- no API key to obtain, rotate, or silently expire.
// gpt-oss-120b beat qwen3-30b, gemma-4 and qwen3.8 on a side-by-side 2026-10-19:
// sharper ideas, tighter briefs, and it is on the free plan (kimi, glm-5.3 and
// deepseek-v4 are not).
const GEMMA_MODEL = '@cf/openai/gpt-oss-120b';

// SPARK_AI_MODEL names a model of our own on Workers AI. It goes first when set, and
// the stock model answers if it fails or its answer cannot be used, so trying one cannot stop the feed.
// SPARK_AI_LORA adds our own fine-tune (a LoRA adapter on the Cloudflare account) on top of it.
async function callGemma(prompt, maxTokens = 1200, temperature = 0.9, usable = Boolean) {
  const own = process.env.SPARK_AI_MODEL;
  if (own) {
    try {
      const text = await runModel(own, prompt, maxTokens, temperature, process.env.SPARK_AI_LORA);
      if (usable(text)) return text;
      console.error('[AI] Own model gave nothing usable, using the stock one');
    } catch (err) { console.error('[AI] Own model failed, using the stock one:', err.message); }
  }
  return runModel(GEMMA_MODEL, prompt, maxTokens, temperature);
}

// The swarm: different models pitch at the same time, so the feed does not sound like one voice.
// Picked on a side-by-side 2026-12-28. Gemma 4 and GLM 4.7 spent the whole budget thinking.
const WRITERS = [
  '@cf/deepseek-ai/deepseek-v4.1-flash-1214',
  GEMMA_MODEL,
  '@cf/thinkingmachines/inkling-2-small',
  '@cf/meta/llama-4-scout-17b-16e-instruct'
];
const BUILDER = '@cf/deepseek-ai/deepseek-v4.1-flash-1214';
const PAINTER = '@cf/black-forest-labs/flux-1-schnell';

// One prompt to every writer. A model that fails or mumbles is dropped; the rest carry on.
async function swarm(prompt) {
  const own = process.env.SPARK_AI_MODEL;
  const lora = process.env.SPARK_AI_LORA;
  const answers = await Promise.allSettled([
    ...(own ? [runModel(own, prompt, 2000, 0.9, lora)] : []),
    ...WRITERS.map(m => runModel(m, prompt, 2000, 0.9))
  ]);
  for (const a of answers) if (a.status === 'rejected') console.error('[AI] A writer failed:', a.reason && a.reason.message);
  return answers.filter(a => a.status === 'fulfilled' && hasIdea(a.value)).map(a => parseJsonish(a.value));
}

// A model that never answers must not hold the whole swarm, or the person waiting, with it.
function within(ms, work) {
  let timer;
  const late = new Promise((_, fail) => { timer = setTimeout(() => fail(new Error('model timed out')), ms); });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

async function runModel(model, prompt, maxTokens, temperature, lora) {
  // DeepSeek thinks out loud by default, which ate the whole budget and cut pages off (2026-12-28).
  const quiet = model === BUILDER && { chat_template_kwargs: { thinking: false } };
  const ai = globalThis.__env && globalThis.__env.AI;
  if (!ai) throw new Error('AI binding unavailable');
  const out = await within(45_000, ai.run(model, {
    messages: [{ role: 'user', content: prompt }],
    temperature,
    max_tokens: maxTokens,
    ...(lora && { lora }),
    ...quiet
  }));
  const msg = out && out.choices && out.choices[0] && out.choices[0].message;
  const raw = (out && out.response) || (msg && msg.content) || (msg && msg.reasoning) || '';
  // Workers AI sometimes hands back an already-parsed object rather than text.
  // Re-serialise it so callers keep their one contract: this returns a string.
  const text = typeof raw === 'string' ? raw : JSON.stringify(raw);
  return text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
}

// Models wrap JSON in prose or fences however they feel that day. Strip fences,
// then fall back to the first {...} in the text -- same tolerance the old daemon
// needed for its arrays. Returns null rather than throwing.
function parseJsonish(text) {
  const clean = String(text || '').replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  try { return JSON.parse(clean); } catch { /* fall through */ }
  const start = clean.indexOf('{');
  const end = clean.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(clean.slice(start, end + 1)); } catch { return null; }
}

// What each caller can use from an answer.
const hasIdea = text => { const i = parseJsonish(text); return !!(i && i.title && i.content); };
const hasPick = text => Number.isInteger((parseJsonish(text) || {}).best);
const hasBrief = text => { const b = parseJsonish(text); return !!(b && b.spec && b.plan); };
const ideasIn = text => ((parseJsonish(text) || {}).ideas || []).filter(i => i && i.title && i.content).slice(0, 3);
const PAGE = /<(?:!doctype html|html)[\s\S]*<\/html>/i;

// --- generate (cron: post one AI idea) ---

const words = t => new Set(String(t).toLowerCase().match(/[a-z0-9]+/g) || []);

// A repeat is a title sharing half its words with a recent one, or opening
// with a word two recent titles already open with.
function tooSimilar(title, recentTitles) {
  const mine = words(title);
  const first = String(title).trim().split(/\s+/)[0].toLowerCase();
  let sameOpening = 0;
  for (const other of recentTitles) {
    const theirs = words(other);
    const shared = [...mine].filter(w => theirs.has(w)).length;
    if (shared / (mine.size + theirs.size - shared) >= 0.5) return true;
    if (String(other).trim().split(/\s+/)[0].toLowerCase() === first) sameOpening++;
  }
  return sameOpening >= 2;
}

// How every idea on the board is written, for the daily swarm and for brainstorms.
const ELI10 =
  `Write it so a ten-year-old gets it in one read. Short everyday words. No jargon, no job slang, no hype.\n` +
  `Title: 2 to 4 words, says what it does, no colon.\n` +
  `Content: two short sentences, under 25 words total. First: what is annoying. Second: what you tap, type or paste, and what you get.\n` +
  `The app must really work as one web page with no internet. No photo or voice recognition, no looking things up, no guessing.\n` +
  `Good: {"title": "Pizza Math", "content": "Nobody knows how many pizzas to order. Type how many people are coming and see how many to get."}\n` +
  `Do not copy the example.\n`;

// A cold read picks the simplest draft before anything posts, or turns them all down.
// A judge that errors or mumbles lets the first draft through: a broken judge must not silence the feed.
// The quick model judges; the stock one covers when it fails or mumbles.
async function judge(prompt, maxTokens, temperature, usable) {
  const text = await runModel(BUILDER, prompt, maxTokens, temperature).catch(err => { console.error('[AI] Judge failed:', err.message); return ''; });
  return usable(text) ? text : callGemma(prompt, maxTokens, temperature, usable);
}

async function pickIdea(ideas, ask = judge) {
  let pick;
  try {
    pick = parseJsonish(await ask(
      `You review app ideas for a public idea board and pick the single best one.\n` +
      `Best: a ten-year-old gets it in one read, it fixes something truly annoying, and it is one screen that does one job.\n` +
      `Reject: a tracker, list, reminder, dashboard, marketplace, social network or "AI assistant"; anything that needs a camera, live data or a gadget to work; anything vague or full of job words.\n` +
      ideas.map((i, n) => `${n + 1}. ${i.title}: ${i.content}`).join('\n') +
      `\n\nReply with ONLY JSON: {"best": the number, or 0 if all should be rejected, "reason": "under 12 words"}`,
      1000, 0.2, hasPick
    ));
  } catch { return { idea: ideas[0] }; }
  if (!pick || !Number.isInteger(pick.best) || pick.best > ideas.length || pick.best < 0) return { idea: ideas[0] };
  if (pick.best === 0) return { idea: null, reason: String(pick.reason || 'generic') };
  return { idea: ideas[pick.best - 1] };
}

const GEN_CATEGORIES = ['tech', 'productivity', 'finance', 'health', 'sustainability'];

// Left to itself the model wrote "Shared X tracker for roommates" for a month.
// Starting from a named group of people forces a real, specific job to fix.
const GEN_ANGLES = ['night-shift nurses', 'wedding photographers', 'small landlords',
  'high school robotics coaches', 'beekeepers', 'independent pharmacists', 'food truck owners',
  'court interpreters', 'long-haul truckers', 'church treasurers', 'ESL tutors',
  'HVAC technicians', 'dog groomers', 'indie game devs', 'community theatre directors',
  'farmers market vendors', 'new immigrants filing taxes', 'used bookstore owners',
  'climbing gyms', 'school bus dispatchers', 'freelance translators', 'home care aides',
  'municipal clerks', 'tattoo artists', 'marine mechanics', 'youth soccer leagues',
  'podcast editors', 'museum registrars', 'solar installers', 'wildland firefighters'];

// Learn from this board's own votes. Only gemma's ideas: text other people wrote stays out of
// the examples. Votes are a nudge, so a failed lookup must not cost anyone an idea.
async function likedIdeas() {
  const top = await sparkRequest('posts?author_username=eq.gemma&select=title,content,score&order=score.desc&limit=5')
    .catch(err => { console.error('[AI] Top ideas lookup failed:', err.message); return []; });
  return (Array.isArray(top) ? top : []).filter(r => r.score > 0);
}

function likedPrompt(liked, but) {
  if (!liked.length) return '';
  return `Readers voted these up. Learn what makes them useful, but ${but}:\n` +
    liked.map(r => `- ${r.title}: ${String(r.content).split('\n')[0].slice(0, 300)}`).join('\n') + '\n';
}

async function handleGenerate(req, res) {
  // Vercel strips inbound x-vercel-* headers, so this only passes for real cron
  // invocations. Manual trigger: daemon secret as bearer.
  const auth = req.headers.authorization || '';
  const isCron = !!req.headers['x-vercel-cron'];
  const isDaemon = process.env.SPARK_DAEMON_SECRET && auth === 'Bearer ' + process.env.SPARK_DAEMON_SECRET;
  if (!isCron && !isDaemon) return res.status(401).json({ error: 'Unauthorized' });

  const recent = await sparkRequest('posts?select=title&order=created_at.desc&limit=20');
  const titles = (Array.isArray(recent) ? recent : []).map(r => r.title);
  const recentTitles = titles.map(t => '- ' + t).join('\n');

  const liked = await likedIdeas();
  const likedText = likedPrompt(liked, 'pick a different subject, group and wording');
  const taken = [...new Set([...titles, ...liked.map(r => r.title)])];

  // The model copies the shape of whatever it is shown ("Shared X tracker for
  // roommates", five days running), so a rejected draft gets another try in a
  // fresh category. Three misses post nothing: a quiet day beats a repeat.
  // First try starts from today's real observation, if any; retries fall back
  // to a random group so a rejected seed never costs the day its idea.
  const todaySeed = seedFor();
  let idea, category, usedSeed = null, miss = { error: 'No model returned a usable idea' };
  for (let attempt = 0; attempt < 3; attempt++) {
    category = GEN_CATEGORIES[Math.floor(Math.random() * GEN_CATEGORIES.length)];
    usedSeed = attempt === 0 ? todaySeed : null;
    const angle = GEN_ANGLES[Math.floor(Math.random() * GEN_ANGLES.length)];
    const start = usedSeed
      ? `Start from this real observation, and make the idea your own rather than restating it: ${usedSeed.seed}`
      : `Start from this group of people: ${angle}.`;
    const drafts = await swarm(
      `Invent one tiny app for a public idea board. Category: ${category}. ${start}\n` +
      `Pick one small annoying thing they do by hand. Keep it stupid simple: one screen, one job, no accounts, no gadgets, buildable in a weekend. Not a tracker, list, calendar, bill splitter or reminder. No apps for roommates or families.\n` +
      ELI10 +
      likedText +
      `Already posted, do not repeat:\n${recentTitles}\n\n` +
      `Reply with ONLY JSON: {"title": "...", "content": "..."}`
    );
    if (!drafts.length) continue;
    const fresh = drafts.filter(d => !tooSimilar(d.title, taken));
    if (!fresh.length) { miss = { error: 'Idea too close to a recent post', raw: drafts[0].title }; continue; }
    const pick = await pickIdea(fresh);
    if (pick.idea) { idea = pick.idea; break; }
    miss = { error: 'Judge turned every idea down', raw: pick.reason };
  }

  // 422, not 502: Cloudflare's edge swallows a 5xx body and serves its own
  // error page, which hid this failure entirely the first time it happened.
  if (!idea) return res.status(422).json(miss);

  const rows = await sparkRequest('posts', {
    method: 'POST',
    body: {
      id: 'post-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
      title: String(idea.title).slice(0, 200),
      content: (String(idea.content) + (usedSeed ? '\n\nSparked by ' + usedSeed.src : '')).slice(0, 2000),
      category,
      author_username: 'gemma',
      author_user_id: 'system',
      score: 0,
      created_at: new Date().toISOString()
    },
    useServiceRole: true
  });
  const row = Array.isArray(rows) ? rows[0] : rows;
  return res.status(201).json({ post: row });
}

// --- enrich ---

async function handleEnrich(req, res) {
  if (req.method === 'POST') {
    // Either a signed-in user, or the cron worker presenting the daemon secret
    // (same bearer check handleGenerate uses). The cron path skips the per-IP
    // limit: one scheduled call must not compete with real users' budget.
    const auth = req.headers.authorization || '';
    const isDaemon = !!process.env.SPARK_DAEMON_SECRET &&
      auth === 'Bearer ' + process.env.SPARK_DAEMON_SECRET;
    if (!isDaemon) {
      const user = parseToken(req.headers.authorization, req.headers.cookie);
      if (!user) return res.status(401).json({ error: 'Authentication required' });
      if (!checkRateLimit('enrich:' + getIp(req), 5, 60_000)) {
        return res.status(429).json({ error: 'Too many requests' });
      }
    }

    let { id, spec, plan } = req.body || {};
    if (!id) return res.status(400).json({ error: 'id required' });
    // Only the daemon may hand in its own text; from anyone else it would overwrite a stranger's post.
    if (!isDaemon) spec = plan = undefined;

    // No client-supplied spec/plan (daemon path) -> generate them with Gemma.
    if (!spec || !plan) {
      const rows = await sparkRequest(`posts?id=eq.${encodeURIComponent(id)}&select=title,content,category`);
      if (!Array.isArray(rows) || !rows.length) return res.status(404).json({ error: 'Post not found' });
      const p = rows[0];
      const text = await callGemma(
        `Idea: "${p.title}" (${p.category})\n${p.content}\n\n` +
        `Write a tight build brief.\n` +
        `spec: 3 to 5 markdown bullets, each under 15 words: the core screen, the one feature that matters, data source, what to leave out.\n` +
        `plan: 4 to 6 numbered steps, each under 15 words, first step shippable in a weekend.\n` +
        `No intro, no filler, no "user-friendly". Reply with ONLY JSON: {"spec": "...", "plan": "..."}`,
        1200, undefined, hasBrief
      );
      const gen = parseJsonish(text);
      if (!gen) return res.status(422).json({ error: 'Model returned unparseable enrichment', raw: text.slice(0, 300) });
      spec = gen.spec;
      plan = gen.plan;
      if (!spec || !plan) return res.status(422).json({ error: 'Incomplete enrichment', raw: text.slice(0, 300) });
    }

    await sparkRequest(`posts?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: {
        enriched: true,
        enrichment_plan: plan,
        enrichment_spec: spec,
        enrichment_completed_at: new Date().toISOString()
      },
      useServiceRole: true
    });

    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

// --- rewrite (cron: shorten one older wordy AI idea) ---

// The "Sparked by" credit is kept as it is and does not count towards the length.
const CREDIT = /\n\nSparked by \S+\s*$/;
const wordCount = t => String(t).replace(CREDIT, '').split(/\s+/).filter(Boolean).length;
// Short enough that the worker (over 35 words) never picks the same post again.
const hasRewrite = text => hasIdea(text) && wordCount(parseJsonish(text).content) <= 30 && !/\u2014|\p{Extended_Pictographic}/u.test(text);

async function handleRewrite(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  // Daemon only: this writes over a post.
  if (!process.env.SPARK_DAEMON_SECRET || req.headers.authorization !== 'Bearer ' + process.env.SPARK_DAEMON_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const { id } = req.body || {};
  if (!id) return res.status(400).json({ error: 'id required' });

  const rows = await sparkRequest(`posts?id=eq.${encodeURIComponent(id)}&select=title,content,author_username,author_user_id`);
  if (!Array.isArray(rows) || !rows.length) return res.status(404).json({ error: 'Post not found' });
  const p = rows[0];
  // Never touch what a person wrote.
  if (p.author_username !== 'gemma' || p.author_user_id !== 'system' || wordCount(p.content) <= 35) {
    return res.status(409).json({ error: 'Not a wordy AI idea' });
  }
  const store = globalThis.__env && globalThis.__env.BUILDS;
  if (!store) return res.status(503).json({ error: 'Nowhere to keep the old text' });

  const text = await callGemma(
    `Rewrite this app idea. Keep the same idea, do not invent a new one.\n` +
    `Title: "${p.title}"\n${String(p.content).replace(CREDIT, '')}\n\n` +
    `Write it so a ten-year-old gets it in one read. Short everyday words. No jargon, no hype, no emojis, no em dashes.\n` +
    `Title: 2 to 4 words, says what it does, no colon.\n` +
    `Content: two short sentences, under 25 words total. First: what is annoying. Second: what you do, and what you get.\n` +
    `Reply with ONLY JSON: {"title": "...", "content": "..."}`,
    1000, 0.4, hasRewrite
  );
  if (!hasRewrite(text)) return res.status(422).json({ error: 'No usable rewrite' });
  const idea = parseJsonish(text);

  // The old words are kept first, so a bad rewrite can be put back.
  await store.put('was:' + id, JSON.stringify({ title: p.title, content: p.content }));
  await sparkRequest(`posts?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: {
      title: String(idea.title).slice(0, 200),
      content: String(idea.content).slice(0, 1800) + (String(p.content).match(CREDIT) || [''])[0]
    },
    useServiceRole: true
  });
  return res.status(200).json({ ok: true });
}

// --- build (write a one-page working version of an idea) ---

// The page goes back to whoever asked. It is model output built from text strangers wrote, so a
// client must only ever show it in a sandboxed frame. The cron worker asks with the daemon secret,
// and only then is the link put on the post, for everyone to try.
async function handleBuild(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const isDaemon = !!process.env.SPARK_DAEMON_SECRET &&
    req.headers.authorization === 'Bearer ' + process.env.SPARK_DAEMON_SECRET;
  const user = isDaemon ? null : parseToken(req.headers.authorization, req.headers.cookie);
  if (!isDaemon && !user) return res.status(401).json({ error: 'Authentication required' });

  const { id, change, from } = req.body || {};
  if (!id) return res.status(400).json({ error: 'id required' });
  const changing = change !== undefined;
  if (changing && (typeof change !== 'string' || !change.trim() || change.length > 500)) {
    return res.status(400).json({ error: 'Say what to change, in 500 letters or fewer.' });
  }
  // ponytail: counted in memory, so a fresh isolate starts over. Count in D1 if the AI bill shows it matters.
  const perMinute = changing ? ['change:', 4] : ['build:', 2];
  if (!isDaemon && (!checkRateLimit(perMinute[0] + getIp(req), perMinute[1], 60_000) || !checkRateLimit('buildday:' + user.userId, 20, 86_400_000))) {
    return res.status(429).json({ error: 'Too many requests' });
  }

  const rows = await sparkRequest(`posts?id=eq.${encodeURIComponent(id)}&select=title,content,enrichment_spec,linked_repo,author_user_id`);
  if (!Array.isArray(rows) || !rows.length) return res.status(404).json({ error: 'Post not found' });
  const p = rows[0];
  // The page to change comes from our own store by key, never from the caller.
  const before = changing ? await openBuild(from) : null;
  if (changing && !before) return res.status(404).json({ error: 'That app is not here. Build it again.' });
  const prompt = changing
    ? `Here is a small working web page, made from the idea "${p.title}".\n\n${withoutKit(before.html)}\n\n` +
      `Change this: ${change.trim()}\n\n` +
      `Keep everything else working and looking as it does.\n` +
      `People already have data saved by the page above, in exactly the shape it passes to keep(). kept() returns that old shape the first time. If you change the shape, turn the old one into the new one so nothing is lost.\n${PAGE_RULES}`
    : `Build this idea as one small working web page.\n` +
      `Idea: "${p.title}"\n${p.content}\n${p.enrichment_spec ? `Spec:\n${p.enrichment_spec}\n` : ''}\n` +
      `Keep it stupid simple: one screen, one job, and it must really work when tapped. Start with a little sample data, unless the app is about the person's own photos: then start empty and say what to do first.\n` +
      `Check the sums against the sample data: the first screen must show a sensible, correct result.\n${PAGE_RULES}`;
  // The better builder first; the stock model covers for it when it fails or gets cut off.
  let text = await runModel(BUILDER, prompt, 12000, 0.4).catch(err => { console.error('[AI] Builder failed:', err.message); return ''; });
  if (!PAGE.test(text)) text = await callGemma(prompt, 8000, 0.4, t => PAGE.test(t));
  // A page cut off at the token limit has no closing tag, and half a script does nothing.
  const page = text.match(PAGE);
  if (!page) return res.status(422).json({ error: 'That one did not come together. Try again.' });
  // Stored without the kit and served with it, so an older app gets today's kit.
  const html = withoutKit(page[0]);
  // Your own changes keep the app's data slot, so people who use your app keep what they typed. A change to someone
  // else's gets a new slot: their link must never open your data.
  const by = isDaemon ? 'daemon' : user.userId;
  const { share, root } = await keepBuild(p.title, html, before && before.by === by ? before.root || from : null, by);
  // The schedule and the idea's own author put the app on the card. Never replaces a link someone added
  // by hand; an author's newer version does replace their older app.
  const mine = !isDaemon && p.author_user_id === user.userId;
  const free = !p.linked_repo || (mine && /\/try\?k=[\w-]{12}$/.test(p.linked_repo));
  if (share && free && (isDaemon || mine)) {
    await sparkRequest(`posts?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: { linked_repo: (process.env.APP_URL || 'https://flint.jaybulb.com') + '/try?k=' + share },
      useServiceRole: true
    });
  }
  return res.status(200).json({ html: withKit(html), share, root });
}

// What every built page must stick to, for a first build and for each change.
const PAGE_RULES =
  `One HTML file with its CSS and JavaScript inside. No libraries, links, outside images, network calls, form tags, pop-ups, cookies or localStorage.\n` +
  `It runs in a locked sandbox: no location, clipboard, alerts, confirm or print. These do work:\n` +
  `- Photos: <input type="file" accept="image/*" multiple>, read with FileReader.readAsDataURL. Shrink each one on a canvas to 1400 pixels at most and keep it as a JPEG data URL.\n` +
  `- Remembering: call keep(data) after every change with one plain object holding everything, and const data = await kept() at the start (null the first time). Both are already defined. Never define them.\n` +
  `- Saving a PDF: await savePDF({ title, lines: ["text"], sections: [{ heading, lines: ["text"], photos: [{ src: dataUrl, caption }] }] }). Already defined. After it, a Save the PDF button shows up outside your page, so do not add your own link.\n` +
  `Use only the ones the idea needs. Put what people type into the page with textContent, not innerHTML.\n` +
  `White background, cool greys, dark text, fits a phone. Plain English, no emojis, no em dashes.\n` +
  `Make it look like a finished iPhone app: system font, one big title, large buttons, rounded cards, one accent colour. It is shown at phone, tablet and laptop width.\n` +
  `Reply with ONLY the HTML, from <!doctype html> to </html>.`;

// Only pages this server made are ever stored, so /try cannot be used to host someone's own.
// A failed save costs the share link, never the build. root is the first version's key, shared by its
// maker's later versions. by is who made it, and is never sent out.
async function keepBuild(title, html, root, by) {
  const store = globalThis.__env && globalThis.__env.BUILDS;
  if (!store) return { share: null, root: null };
  const key = require('node:crypto').randomBytes(9).toString('base64url');
  try { await store.put(key, JSON.stringify({ title, html, root: root || key, by })); } catch (err) { console.error('[AI] Build not saved:', err.message); return { share: null, root: null }; }
  return { share: key, root: root || key };
}

async function openBuild(key) {
  const store = globalThis.__env && globalThis.__env.BUILDS;
  const kept = store && /^[\w-]{12}$/.test(String(key || '')) ? await store.get(key) : null;
  return kept ? JSON.parse(kept) : null;
}

async function handleApp(req, res) {
  const kept = await openBuild(req.query && req.query.k);
  if (!kept) return res.status(404).json({ error: 'That app is not here' });
  const { by, ...app } = kept;
  return res.status(200).json({ ...app, html: withKit(withoutKit(app.html)) });
}

// Lets a phone or computer install a built app from its own link.
async function handleManifest(req, res) {
  const key = req.query && req.query.k;
  const app = await openBuild(key);
  if (!app) return res.status(404).json({ error: 'That app is not here' });
  const title = /<title>([^<]{1,60})<\/title>/i.exec(app.html);
  const name = (title && title[1].trim()) || app.title;
  const url = '/try?k=' + key;
  res.setHeader('Content-Type', 'application/manifest+json');
  return res.status(200).send(JSON.stringify({
    id: '/try?k=' + (app.root || key), name, short_name: name.slice(0, 30), start_url: url, scope: '/try', display: 'standalone',
    background_color: '#ffffff', theme_color: '#ffffff',
    icons: [192, 512].map(n => ({ src: `/icon-${n}.svg`, sizes: `${n}x${n}`, type: 'image/svg+xml', purpose: 'any maskable' }))
  }));
}

// --- picture (one image for an idea, shown while its page is being built) ---

async function handlePicture(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!parseToken(req.headers.authorization, req.headers.cookie)) return res.status(401).json({ error: 'Authentication required' });
  const { id } = req.body || {};
  if (!id) return res.status(400).json({ error: 'id required' });
  const who = parseToken(req.headers.authorization, req.headers.cookie).userId;
  if (!checkRateLimit('picture:' + getIp(req), 4, 60_000) || !checkRateLimit('pictureday:' + who, 30, 86_400_000)) return res.status(429).json({ error: 'Too many requests' });

  const rows = await sparkRequest(`posts?id=eq.${encodeURIComponent(id)}&select=title,content`);
  if (!Array.isArray(rows) || !rows.length) return res.status(404).json({ error: 'Post not found' });
  const p = rows[0];
  const ai = globalThis.__env && globalThis.__env.AI;
  if (!ai) throw new Error('AI binding unavailable');
  // The painter letters anything that has a label and letters it badly, so it is given objects, never the idea's words.
  const about = `${p.title}. ${String(p.content).slice(0, 400)}`;
  const scene = await runModel(BUILDER,
    `Name the objects to draw for a picture of this app idea: ${about}\n` +
    `Under 15 words. Only physical things. Nothing that carries writing or numbers: no screens, phones, signs, labels, tags, paper, books, money or clocks. Reply with the objects only.`,
    200, 0.4).catch(err => { console.error('[AI] Scene failed:', err.message); return ''; });
  const out = await within(30_000, ai.run(PAINTER, {
    prompt: `Simple friendly flat illustration of ${scene || about}. Soft colours, plain background, centred.`,
    steps: 4
  }));
  if (!out || !out.image) return res.status(422).json({ error: 'No picture this time.' });
  return res.status(200).json({ image: 'data:image/jpeg;base64,' + out.image });
}

// --- license (Pro: the built page, with your name and terms written into it) ---

const LICENSES = {
  apache: () => `Licensed under the Apache License, Version 2.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License.`,
  own: () => 'All rights reserved. No one may copy, change or share this file without written permission.',
  mit: () => `Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`
};

// The name goes inside an HTML comment, so nothing that could close one gets through.
function licensed(html, name, license, year = new Date().getUTCFullYear()) {
  const who = String(name).replace(/[<>\r\n]/g, ' ').replace(/-{2,}/g, '-').replace(/\s+/g, ' ').trim().slice(0, 80);
  const note = `<!--\n${license === 'mit' ? 'MIT License\n\n' : ''}Copyright (c) ${year} ${who}\n\n${LICENSES[license]()}\n-->\n`;
  return /^\s*<!doctype[^>]*>/i.test(html) ? html.replace(/^\s*<!doctype[^>]*>\s*/i, m => m.trim() + '\n' + note) : note + html;
}

async function handleLicense(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const user = parseToken(req.headers.authorization, req.headers.cookie);
  if (!user) return res.status(401).json({ error: 'Authentication required' });
  const { html, license, name } = req.body || {};
  if (typeof html !== 'string' || html.length > 200_000 || !PAGE.test(html)) return res.status(400).json({ error: 'Build it first' });
  if (!Object.hasOwn(LICENSES, license)) return res.status(400).json({ error: 'license must be own, apache or mit' });
  if (typeof name !== 'string' || !/[\p{L}\p{N}]/u.test(name)) return res.status(400).json({ error: 'Type your name first' });
  // Same rule as brainstorms: if the Pro lookup is down, nobody who paid is turned away.
  const paid = await isPro(user).catch(err => { console.error('[AI] Pro lookup failed:', err.message); return true; });
  if (!paid) return res.status(403).json({ error: 'Licensing comes with Pro.', pro: false });
  return res.status(200).json({ html: licensed(html, name, license) });
}

// --- idea-base ---

async function handleIdeaBase(req, res) {
  if (req.method === 'GET') {
    const offset = Math.max(0, Number.parseInt(req.query && req.query.offset, 10) || 0);
    const rows = await sparkRequest(`idea_bases?order=created_at.desc&limit=50&offset=${offset}`);
    return res.status(200).json({ ideaBases: Array.isArray(rows) ? rows : [] });
  }

  if (req.method === 'POST') {
    const user = parseToken(req.headers.authorization, req.headers.cookie);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    if (!checkRateLimit('ideabase:' + getIp(req), 2, 60_000)) {
      return res.status(429).json({ error: 'Too many requests' });
    }

    const { topic, description } = req.body || {};
    if (!topic || typeof topic !== 'string' || topic.length > 200) {
      return res.status(400).json({ error: 'topic required (max 200 chars)' });
    }

    // Each brainstorm costs an AI call. If the Pro lookup is down, nobody who paid should be turned away.
    const paid = await isPro(user).catch(err => { console.error('[AI] Pro lookup failed:', err.message); return true; });
    const limit = paid ? BRAINSTORMS.pro : BRAINSTORMS.free;
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const recent = await sparkRequest(`idea_bases?created_by=eq.${encodeURIComponent(user.userId)}&created_at=gt.${encodeURIComponent(since)}&select=id&limit=${limit}`);
    if (Array.isArray(recent) && recent.length >= limit) {
      // 403, not 429: the iPhone and Mac apps answer 429 with their own "try again shortly". They show this
      // sentence as it is, so it can't mention a price.
      return res.status(403).json({ error: `That's ${limit === 1 ? 'your brainstorm' : `all ${limit} brainstorms`} for today. Try again tomorrow.`, limit, pro: paid });
    }

    // The daemon that used to fill a queued topic is gone, so write the ideas now:
    // three in one call, posted as gemma, and the base links them.
    const liked = await likedIdeas();
    const text = await callGemma(
      `Topic: ${topic}\n${description ? `Context: ${String(description).slice(0, 500)}\n` : ''}` +
      `Invent three different tiny apps on this topic. Each fixes one annoying thing people do by hand. One screen, one job. Not a tracker, list, calendar or reminder.\n` +
      ELI10 +
      likedPrompt(liked, 'stay on the topic above and do not repeat them') +
      `Reply with ONLY JSON: {"ideas": [{"title": "...", "content": "..."}]}`,
      2000, undefined, t => ideasIn(t).length > 0
    );
    const ideas = ideasIn(text);
    if (!ideas.length) return res.status(422).json({ error: 'Model returned no ideas', raw: String(text).slice(0, 300) });

    const post_ids = [];
    for (const idea of ideas) {
      const id = 'post-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
      await sparkRequest('posts', {
        method: 'POST',
        body: {
          id,
          title: String(idea.title).slice(0, 200),
          content: String(idea.content).slice(0, 2000),
          category: 'tech',
          author_username: 'gemma',
          author_user_id: 'system',
          score: 0,
          created_at: new Date().toISOString()
        },
        useServiceRole: true
      });
      post_ids.push(id);
    }

    const rows = await sparkRequest('idea_bases', {
      method: 'POST',
      body: {
        topic,
        description: description || null,
        post_ids,
        pending: false,
        created_by: user.userId,
        created_at: new Date().toISOString()
      },
      useServiceRole: true
    });

    const row = Array.isArray(rows) ? rows[0] : rows;
    return res.status(201).json({ ideaBase: row });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

// --- rfs (YC Requests for Startups, scraped + cached) ---

let rfsCache = { items: null, ts: 0 };
const RFS_TTL_MS = 12 * 60 * 60 * 1000;
const RFS_ENTRY_RE = /<div id="([\w-]+)"><div class="border[^"]*py-10[^"]*"><div class="w-full"><div class="mb-6"><h3[^>]*>([^<]+)<span.*?<\/h3><span[^>]*>By<!-- --> (.*?)<\/span><\/div>.*?whitespace-pre-wrap[^>]*>(.*?)<\/div><\/div><\/div><\/div><\/div><\/div>/gs;

function stripTags(s) {
  return s.replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&') // first, so "&amp;quot;" is decoded by the next line
    .replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ').trim();
}

async function fetchRfs() {
  const res = await fetch('https://www.ycombinator.com/rfs', { headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`YC fetch failed: ${res.status}`);
  const html = await res.text();
  const items = [];
  let m;
  while ((m = RFS_ENTRY_RE.exec(html))) {
    items.push({
      slug: m[1],
      title: stripTags(m[2]),
      author: stripTags(m[3]),
      description: stripTags(m[4]),
      url: `https://www.ycombinator.com/rfs#${m[1]}`
    });
  }
  return items;
}

async function handleRfs(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const fresh = rfsCache.items && (Date.now() - rfsCache.ts) < RFS_TTL_MS;
  if (!fresh) {
    try {
      const items = await fetchRfs();
      if (items.length) rfsCache = { items, ts: Date.now() };
    } catch (err) {
      console.error('[AI] rfs fetch failed', err.message);
      // ponytail: serve stale cache on fetch failure, only 500 if we have nothing
      if (!rfsCache.items) return res.status(502).json({ error: 'Could not fetch YC RFS' });
    }
  }

  return res.status(200).json({ rfs: rfsCache.items || [], cachedAt: rfsCache.ts });
}

// --- notes ---

async function handleNotes(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });

  const id = req.query && req.query.id;
  if (!id) return res.status(400).json({ error: 'id required' });

  const rows = await sparkRequest(
    `posts?id=eq.${encodeURIComponent(id)}&select=id,title,content,category,score,linked_repo,enrichment_plan,enrichment_spec,created_at`
  );

  if (!Array.isArray(rows) || rows.length === 0) {
    return res.status(404).json({ error: 'Post not found' });
  }

  const p = rows[0];
  const lines = [
    `---`,
    `id: ${p.id}`,
    `title: ${p.title}`,
    `category: ${p.category || 'tech'}`,
    `score: ${p.score || 0}`,
    p.linked_repo ? `repo: ${p.linked_repo}` : null,
    `created_at: ${p.created_at}`,
    `license: ${IDEA_LICENSE}`,
    `---`,
    ``,
    `# ${p.title}`,
    ``,
    p.content,
  ];

  if (p.enrichment_spec) lines.push('', '## Spec', '', p.enrichment_spec);
  if (p.enrichment_plan) lines.push('', '## Plan', '', p.enrichment_plan);

  const markdown = lines.filter(l => l !== null).join('\n');
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="flint-${p.id}.md"`);
  return res.status(200).send(markdown);
}

// --- router ---

module.exports = async function handler(req, res) {
  try {
    const type = req.query && req.query.type;
    if (type === 'enrich') return await handleEnrich(req, res);
    if (type === 'build') return await handleBuild(req, res);
    if (type === 'app') return await handleApp(req, res);
    if (type === 'manifest') return await handleManifest(req, res);
    if (type === 'picture') return await handlePicture(req, res);
    if (type === 'license') return await handleLicense(req, res);
    if (type === 'idea-base') return await handleIdeaBase(req, res);
    if (type === 'notes') return await handleNotes(req, res);
    if (type === 'rfs') return await handleRfs(req, res);
    if (type === 'generate') return await handleGenerate(req, res);
    if (type === 'rewrite') return await handleRewrite(req, res);
    return res.status(400).json({ error: 'type required: enrich | build | picture | license | idea-base | notes | rfs | generate | rewrite' });
  } catch (err) {
    console.error('[AI]', err.message);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
module.exports.tooSimilar = tooSimilar;
module.exports.pickIdea = pickIdea;
module.exports.licensed = licensed;
