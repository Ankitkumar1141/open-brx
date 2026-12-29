// The site build refuses explainer files that do not come from one render (site/lib/explain.mjs), and the
// pages show their player. The fixtures use their own folder, never the real site/media.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { explainers, EXPLAINERS } from '../lib/explain.mjs';
import { VIDEOS, brokenClaims, transcript } from '../explain/scripts.mjs';
import { sha256 } from '../lib/highlight.mjs';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dirs = [];
test.afterAll(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });
function render() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'explain-'));
  dirs.push(dir);
  for (const id of EXPLAINERS) {
    const files = {};
    for (const f of [`explain-${id}.mp4`, `explain-${id}-poster.jpg`]) { fs.writeFileSync(path.join(dir, f), f); files[f] = sha256(Buffer.from(f)); }
    fs.writeFileSync(path.join(dir, `explain-${id}.json`), JSON.stringify({ files, title: 'What is it?', seconds: 40, transcript: ['Hello.'] }));
  }
  return dir;
}

test('one render per video: no problems', () => {
  const { videos, problems } = explainers(render());
  expect(problems).toEqual([]);
  expect(Object.keys(videos)).toEqual(EXPLAINERS);
});

test('a changed file, a missing file and a broken record are each named', () => {
  const dir = render();
  fs.writeFileSync(path.join(dir, 'explain-platform.mp4'), 'other');
  fs.rmSync(path.join(dir, 'explain-manual-poster.jpg'));
  fs.writeFileSync(path.join(dir, 'explain-mcp.json'), '{');
  const { problems } = explainers(dir);
  expect(problems).toHaveLength(3);
  expect(problems[0]).toContain('explain-platform.mp4 is from another render');
  expect(problems[1]).toContain('explain-manual-poster.jpg');
  expect(problems[2]).toContain('site/media/explain-mcp');
});

test('the published videos say what the scripts and the docs say today', () => {
  const { videos } = explainers(path.join(SITE, 'media'));
  for (const id of EXPLAINERS) {
    expect(brokenClaims(id, path.dirname(SITE))).toEqual([]);
    expect(videos[id].title).toBe(VIDEOS[id].title);
    expect(videos[id].transcript, `${id}: scripts.mjs changed after the render`).toEqual(transcript(id));
  }
});

for (const [url, id] of [['/platform/', 'platform'], ['/manual/', 'manual'], ['/', 'platform'], ['/', 'mcp'], ['/docs/host', 'setup'], ['/docs/host', 'host'], ['/arsenal/', 'weapons']]) {
  test(`${url} plays the ${id} explainer on demand, with its transcript`, async ({ page }) => {
    await page.goto(url);
    const figure = page.locator(`figure.explain:has(source[src*="explain-${id}."])`);
    await expect(figure).toHaveCount(1);
    const video = figure.locator('video');
    expect(await video.evaluate(v => [v.paused, v.autoplay, v.muted, v.controls, v.preload])).toEqual([true, false, false, true, 'none']);
    await figure.scrollIntoViewIfNeeded();
    await video.evaluate(v => { v.muted = true; return v.play(); });
    await expect.poll(() => video.evaluate(v => v.currentTime)).toBeGreaterThan(0);
    await figure.locator('summary').click();
    await expect(figure.locator('details p')).toBeVisible();
  });
}
