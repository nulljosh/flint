// Writes training examples for a model of our own: the model's ideas that people voted up,
// one JSON chat per line. Only reads the public feed.
//
// Usage: node scripts/training-data.mjs > ideas.jsonl
import { pathToFileURL } from 'node:url';

const SITE = process.env.SPARK_API_URL || 'https://flint.jaybulb.com';
const CREDIT = /\n\nSparked by \S+\s*$/;

// Text other people wrote stays out, and so do the older wordy ideas (over 35 words).
export function examples(posts) {
  return posts
    .filter(p => p.author?.username === 'gemma' && p.author?.userId === 'system' && p.score > 0)
    .map(p => ({ category: p.category, title: p.title, content: String(p.content).replace(CREDIT, '') }))
    .filter(p => p.content.split(/\s+/).filter(Boolean).length <= 35)
    .map(({ category, title, content }) => ({
      messages: [
        { role: 'user', content: `Invent one tiny app for a public idea board. Category: ${category}.\nReply with ONLY JSON: {"title": "...", "content": "..."}` },
        { role: 'assistant', content: JSON.stringify({ title, content }) }
      ]
    }));
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const res = await fetch(`${SITE}/api/posts?limit=1000`);
  if (!res.ok) throw new Error(`posts ${res.status}`);
  const found = examples((await res.json()).posts);
  for (const example of found) console.log(JSON.stringify(example));
  console.error(`${found.length} example(s)`);
}
