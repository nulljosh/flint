import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, relative } from 'node:path';
import { tmpdir } from 'node:os';

const root = new URL('../shells', import.meta.url).pathname;
const shells = {};
for (const e of readdirSync(root, { recursive: true, withFileTypes: true })) {
  if (e.isFile()) shells[relative(root, join(e.parentPath, e.name))] = readFileSync(join(e.parentPath, e.name), 'utf8');
}
const canvas = { getContext: () => ({ fillRect() {}, fillText() {}, measureText: () => ({}) }), toBlob: done => done(new Blob(['png'])) };
const window = {};
new Function('window', 'document', 'DOMParser', 'fetch', readFileSync(new URL('../web/native.js', import.meta.url), 'utf8'))(
  window, { createElement: () => canvas },
  class { parseFromString(html) { return { title: /<title>(.*?)<\/title>/.exec(html)?.[1] || '' }; } },
  async () => Response.json(shells));

const open = async (kind, html) => {
  const { file, name } = await window.NativeApp.pack(kind, html, 'Fallback idea');
  const path = join(mkdtempSync(join(tmpdir(), 'flint-')), name);
  writeFileSync(path, Buffer.from(await file.arrayBuffer()));
  execFileSync('unzip', ['-tq', path]);
  return { name, read: f => execFileSync('unzip', ['-p', path, f], { encoding: 'utf8' }) };
};

describe('native projects', () => {
  it('packs a real zip with the app, its name and its id', async () => {
    const page = '<!doctype html><title>Photo Log</title>é';
    const apple = await open('apple', page);
    expect(apple.name).toBe('photo-log-apple.zip');
    expect(apple.read('photo-log-apple/App/app.html')).toBe(page);
    const settings = apple.read('photo-log-apple/App.xcconfig');
    expect(settings).toContain('PRODUCT_NAME = Photo Log\n');
    expect(settings).toContain('PRODUCT_BUNDLE_IDENTIFIER = app.flint.photolog\n');
    const android = await open('android', page);
    expect(android.read('photo-log-android/app/src/main/assets/app.html')).toBe(page);
    expect(android.read('photo-log-android/app/build.gradle')).toContain("applicationId 'app.flint.photolog'");
  });
  it('lets nothing from the name out into the project files', async () => {
    const { name, read } = await open('android', `<title>1 A'b"</string>$(x) &amp; // \\</title>`);
    const strings = read(name.replace('.zip', '/app/src/main/res/values/strings.xml'));
    expect(strings.match(/app_name">([^<]*)</)[1]).toMatch(/^[\p{L}\p{N} -]+$/u);
    expect(read(name.replace('.zip', '/app/build.gradle'))).toMatch(/applicationId 'app\.flint\.[a-z][a-z0-9]*'/);
  });
});
