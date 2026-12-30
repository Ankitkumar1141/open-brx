// The launch page: every feature row keeps its evidence, every number is counted, and the page shows both.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { features, honours, milestones, voices, work } from '../lib/launch.mjs';
import { GROUPS } from '../launch/features.mjs';
import { inputsForJob } from '../../scripts/lib/jobs.mjs';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(SITE, '..');
const read = rel => fs.readFileSync(path.join(REPO, rel), 'utf8');
const row = over => [{ id: 'x', title: 'X', rows: [{ name: 'Hill', text: 'A hill.', state: 'played', src: ['README.md'], ...over }] }];

test.describe('the inventory', () => {
  test('a row that loses its evidence fails the build', () => {
    expect(features(REPO, 10, row({}))[0].rows[0]).toMatchObject({ name: 'Hill', text: 'A hill.', state: 'played' });
    expect(() => features(REPO, 10, row({ src: [] }))).toThrow(/cites no source/);
    expect(() => features(REPO, 10, row({ src: ['docs/no-such-page.md'] }))).toThrow(/is gone/);
    expect(() => features(REPO, 10, row({ src: ['README.md#words that no page says'] }))).toThrow(/no longer says/);
    expect(() => features(REPO, 10, row({ state: 'tested' }))).toThrow(/unknown state/);
    expect(() => features(REPO, 10, row({ text: 'It has {rockets}.' }))).toThrow(/nothing counts/);
  });

  test('every source is a file that the site gate watches, so an edit there runs this build', () => {
    const watched = inputsForJob('site');
    const unwatched = GROUPS.flatMap(g => g.rows).flatMap(r => r.src).map(s => s.split('#')[0]).filter(s => !watched.some(w => s.startsWith(w)));
    expect(unwatched).toEqual([]);
  });

  test('a state that docs/platform/features.md contradicts fails the build', () => {
    expect(() => features(REPO, 10, row({ same: 'Team Deathmatch', state: 'played' }))).not.toThrow();
    expect(() => features(REPO, 10, row({ same: 'Team Deathmatch', state: 'bench' }))).toThrow(/features\.md says Played/);
    expect(() => features(REPO, 10, row({ same: 'No such row' }))).toThrow(/has no "No such row" row/);
  });

  test('the counts in the text come from the catalogues', () => {
    const all = features(REPO, 2477).flatMap(g => g.rows);
    const on = JSON.parse(read('mcp/brx_mcp/mc/weapons.json')).weapons.filter(w => !w.hidden && !w.pickup_only).length;
    const words = ['Ten', 'Eleven', 'Twelve', 'Thirteen'];
    expect(all.find(r => /starting weapons$/.test(r.name)).name.split(' ')[0]).toBe(words[on - 10] ?? String(on));
    expect(all.find(r => r.name === 'Sound bank').text).toContain('2,477');
    for (const r of all) expect(r.name + r.text, 'an unfilled {key}').not.toMatch(/[{}]/);
  });

  test('no switched-off weapon is sold as a feature', () => {
    const off = JSON.parse(read('mcp/brx_mcp/mc/weapons.json')).weapons.filter(w => w.hidden && w.role !== 'melee').map(w => w.name);
    expect(off.length).toBeGreaterThan(0);
    const text = features(REPO, 1).flatMap(g => g.rows).map(r => r.name + ' ' + r.text).join('\n') + read('docs/platform/launch.md');
    for (const name of off) expect(text).not.toMatch(new RegExp(`\\b${name}\\b`, 'i'));
  });

  test('only the page title names the version, so a new launch wording is one edit', () => {
    const md = read('docs/platform/launch.md');
    expect(md.split('\n')[0]).toMatch(/^# /);
    expect(md.split('\n').slice(1).join('\n')).not.toMatch(/\b\d+\.\d+\b|\bbeta\b/i);
    expect(GROUPS.flatMap(g => [g.title, ...g.rows.flatMap(r => [r.name, r.text])]).join('\n')).not.toMatch(/\b\d+\.\d+\b|\bbeta\b/i);
  });
});

test.describe('the numbers', () => {
  test('the days and the hits are the ones in the log', () => {
    const w = work(REPO);
    const log = read('docs/experiment-log/2026-12.md');
    const table = log.split('\n').filter(l => /^\| .*\| on \| field /.test(l));
    expect(w.hits).toBe(table.reduce((n, l) => n + Number(l.match(/: (\d+) hits/)[1]), 0));
    expect(w.proven).toBeLessThanOrEqual(w.commands);
    expect(milestones(REPO).map(m => m.date)).toEqual(milestones(REPO).map(m => m.date).sort());
  });
});

test.describe('the page', () => {
  test('it shows and numbers every feature, and the counted numbers', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/launch/index.html', { waitUntil: 'load' });
    const text = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
    const onGun = JSON.parse(read('webapp/data/sounds.json')).filter(s => s.on_gun).length;
    const groups = features(REPO, onGun);
    for (const r of groups.flatMap(g => g.rows)) expect(text, `the page lost "${r.name}"`).toContain(r.name);
    const built = groups.filter(g => g.id !== 'later');
    const total = built.flatMap(g => g.rows).length;
    const nums = await page.locator('[data-f]').evaluateAll(els => els.map(e => Number(e.textContent)));
    expect(nums).toEqual(Array.from({ length: total }, (_, i) => i + 1));
    await expect(page.locator('.total b')).toHaveText(String(total));
    const w = work(REPO);
    const shown = await page.locator('.work b').evaluateAll(bs => bs.map(b => Number(b.dataset.n)));
    expect(shown).toEqual([w.commits, w.tests, w.logWords, w.hits, w.closed, w.days, w.commands]);
    expect(text).toContain('LaserTagMods');
    expect(errors).toEqual([]);
  });

  test('each section link has the right count and leads to its section', async ({ page }) => {
    await page.goto('/launch/index.html', { waitUntil: 'load' });
    const links = await page.locator('.ways a').evaluateAll(as => as.map(a => {
      const to = document.querySelector(a.getAttribute('href'));
      return { href: a.getAttribute('href'), n: Number(a.querySelector('b').textContent), rows: to ? (to.closest('section') ?? to).querySelectorAll('[data-f]').length : -1 };
    }));
    expect(links.length).toBe(GROUPS.length - 1);
    for (const l of links) expect(l.rows, l.href).toBe(l.n);
  });

  test('every picture loads', async ({ page }) => {
    await page.goto('/launch/index.html', { waitUntil: 'load' });
    const pics = await page.locator('.tour img').evaluateAll(async is => Promise.all(is.map(async i => {
      i.loading = 'eager';
      await i.decode().catch(() => {});
      return { src: i.getAttribute('src'), ok: i.naturalWidth > 0 };
    })));
    expect(pics.length).toBe(GROUPS.flatMap(g => g.rows).flatMap(r => r.img ?? []).length);
    expect(pics.filter(p => !p.ok)).toEqual([]);
  });

  test('the counter follows the reader', async ({ page }) => {
    await page.goto('/launch/index.html', { waitUntil: 'load' });
    const at = async n => { await page.locator('[data-f]').nth(n - 1).evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); };
    const seen = () => page.locator('[data-tally]').textContent().then(t => parseInt(t, 10));
    await at(30);
    await expect.poll(seen).toBeGreaterThanOrEqual(30);
    const first = await seen();
    await at(200);
    await expect.poll(seen).toBeGreaterThanOrEqual(200);
    expect(first).toBeLessThan(200);
  });

  test('the tables come from the catalogues', async ({ page }) => {
    await page.goto('/launch/index.html', { waitUntil: 'load' });
    const on = JSON.parse(read('mcp/brx_mcp/mc/weapons.json')).weapons.filter(w => !w.hidden && w.role !== 'melee');
    const names = await page.locator('.bal tbody th').evaluateAll(t => t.map(x => x.firstChild.textContent.trim()));
    expect([...names].sort()).toEqual(on.map(w => w.name).sort());
    await expect(page.locator('.voices li')).toHaveCount(voices(REPO).length);
    const h = honours(REPO);
    await expect(page.locator('.medals li')).toHaveCount(Object.values(h).flat().length);
  });

  test('it fits a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/launch/index.html', { waitUntil: 'load' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
});
