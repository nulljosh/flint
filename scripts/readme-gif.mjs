#!/usr/bin/env node
// Record docs/demo.gif for the README: the live feed, then one idea opened as a working app.
// Signed out, so nothing is posted or voted on. Needs ffmpeg and Playwright:
//
//   npm i --no-save playwright && node scripts/readme-gif.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';

const OUT = process.argv[2] || 'docs/demo.gif';
const IDEA = 'Tip Pool Split';
const TYPE = ['350', '5'];   // total tips, staff

const dir = mkdtempSync(join(tmpdir(), 'flint-gif-'));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 760, height: 760 }, colorScheme: 'light' });
await page.addInitScript(() => localStorage.setItem('spark_theme', 'light'));

const frames = [];
const shot = async seconds => {
    const file = join(dir, `${String(frames.length).padStart(4, '0')}.png`);
    await page.screenshot({ path: file });
    frames.push(`file '${file}'\nduration ${seconds}`);
};
// Glide until the element sits `top` pixels down the window.
const glide = async (el, top, steps = 14) => {
    const from = await page.evaluate(() => scrollY);
    const by = (await el.boundingBox()).y - top;
    for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), from + by * t * t * (3 - 2 * t));
        await shot(0.06);
    }
};

await page.goto('https://flint.jaybulb.com/app.html', { waitUntil: 'networkidle' });
await page.keyboard.press('Escape');
const card = page.locator('.idea', { has: page.getByRole('heading', { name: IDEA, exact: true }) });
await card.waitFor();
await shot(1.4);
await glide(card, 90, 24);
await shot(0.8);
await card.getByRole('button', { name: 'Open app' }).click();
const frame = card.locator('.build-frame');
await frame.locator('iframe').waitFor();
await page.waitForTimeout(3000);
await glide(frame, 60);
await shot(1);
const app = frame.frameLocator('iframe');
const boxes = app.locator('input:visible');
for (const [i, text] of TYPE.entries()) {
    await boxes.nth(i).fill('');
    for (const c of text) { await boxes.nth(i).pressSequentially(c); await shot(0.18); }
    await shot(0.4);
}
await page.waitForTimeout(500);
await shot(2.6);
await browser.close();

const list = join(dir, 'list.txt');
writeFileSync(list, frames.join('\n') + '\n' + frames.at(-1).split('\n')[0] + '\n');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-vf',
    'fps=16,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', OUT]);
