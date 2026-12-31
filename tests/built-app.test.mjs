import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';

// The built app is a stranger's words turned into code, so what this side refuses matters most.
const source = readFileSync(new URL('../web/built-app.js', import.meta.url), 'utf8');
const bytes = s => Uint8Array.from(s, c => c.charCodeAt(0));

describe('what a built app may ask for', () => {
  let hear, links, frame, BuiltApp;
  beforeEach(() => {
    links = [];
    frame = { isConnected: true, contentWindow: { postMessage() {} } };
    const window = {};
    new Function('window', 'indexedDB', 'addEventListener', 'removeEventListener', 'document', 'URL', source)(
      window, { open: () => ({}) }, (_, f) => { hear = f; }, () => { hear = null; },
      { createElement: () => ({}) }, { createObjectURL: () => 'blob:x' });
    BuiltApp = window.BuiltApp;
    BuiltApp.connect(frame, { share: 'v1', root: 'v1' }, a => links.push(a), () => {});
  });
  const say = (data, from = frame.contentWindow) => hear({ source: from, data });

  it('hands out a PDF under a safe name', async () => {
    await say({ flint: 'pdf', name: '../a b.exe', bytes: bytes('%PDF-1.4 ...') });
    expect(links.map(a => a.download)).toEqual(['abexe.pdf']);
  });
  it('refuses a file that is not a PDF', async () => {
    await say({ flint: 'pdf', name: 'x', bytes: bytes('MZ not a pdf') });
    await say({ flint: 'pdf', name: 'x', bytes: '%PDF-1.4' });
    expect(links).toEqual([]);
  });
  it('ignores every window but its own frame, and stops listening once that is gone', async () => {
    await say({ flint: 'pdf', name: 'x', bytes: bytes('%PDF-1.4') }, {});
    expect(links).toEqual([]);
    frame.isConnected = false;
    await say({ flint: 'pdf', name: 'x', bytes: bytes('%PDF-1.4') });
    expect(links).toEqual([]);
    expect(hear).toBe(null);
  });
});
