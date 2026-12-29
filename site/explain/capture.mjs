// Real screens for the explainer videos: Mission Control (?mock), the phone HUD (stage harness) and the
// built manual. Writes JPEGs into <out>. Run by build.mjs; the clock and the random seed are fixed.
import fs from 'node:fs/promises';
import path from 'node:path';

const EPOCH = new Date('2026-01-01T12:00:00Z');
const ADDRESS = /(?:\d{1,3}\.){3}\d{1,3}|wss?:\/\//;

async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.clock.runFor(300);
  await page.evaluate(() => {
    for (const a of document.getAnimations()) if (Number.isFinite(a.effect?.getComputedTiming().endTime)) a.finish();
  });
}

async function open(context, url, width, height) {
  const page = await context.newPage();
  await page.setViewportSize({ width, height });
  await page.clock.install({ time: new Date(EPOCH.getTime() - 1000) });
  await page.clock.pauseAt(EPOCH);
  await page.goto(url);
  await page.clock.runFor(3200);
  await settle(page);
  return page;
}

async function boxes(page, locators) {
  const { width, height } = page.viewportSize();
  return Promise.all(locators.map(async l => {
    const b = await l.first().boundingBox();
    if (!b) throw new Error('A pointer target is not on the page');
    return { x: b.x / width, y: b.y / height, w: b.width / width, h: b.height / height };
  }));
}

async function shoot(page, out, name) {
  const text = await page.locator('body').innerText();
  if (text.trim().length < 20) throw new Error(`Empty screen: ${name}`);
  if (ADDRESS.test(text)) throw new Error(`A network address is on screen: ${name}`);
  await page.screenshot({ path: path.join(out, `${name}.jpg`), type: 'jpeg', quality: 92, animations: 'disabled' });
}

export async function captureScreens(browser, { mc, hud, site }, out) {
  await fs.mkdir(out, { recursive: true });
  const context = await browser.newContext({ serviceWorkers: 'block', locale: 'en-GB', timezoneId: 'UTC', deviceScaleFactor: 2, colorScheme: 'dark', reducedMotion: 'reduce' });
  await context.addInitScript(() => {
    let seed = 731;
    Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  });
  const allowed = new Set([mc, hud, site]);
  await context.route('**/*', r => (allowed.has(new URL(r.request().url()).origin) ? r.continue() : r.abort()));

  const marks = {};      // where things are on a screen, as fractions of it, for the pointers in scenes.mjs
  const jobs = [
    async () => {
      const page = await open(context, `${mc}/?mock`, 1280, 800);
      // only the code: the panel around it prints the laptop's address
      await page.getByText('ARMORY', { exact: true }).first().click();
      await page.getByRole('button', { name: /show qr codes/i }).click();
      const code = page.getByAltText('node join QR');
      await code.waitFor();
      await code.screenshot({ path: path.join(out, 'mc-code.jpg'), type: 'jpeg', quality: 92 });
      await page.locator('[data-gun-card="GUN-A"]').screenshot({ path: path.join(out, 'mc-gun.jpg'), type: 'jpeg', quality: 92 });
      for (const [tab, name] of [['PLAY', 'mc-play'], ['KIT', 'mc-kit'], ['LOBBY', 'mc-lobby']]) {
        await page.getByText(tab, { exact: true }).first().click();
        await page.clock.runFor(1000);
        await settle(page);
        await shoot(page, out, name);
        if (name === 'mc-play') marks.play = await boxes(page, [page.getByRole('button', { name: /team deathmatch/i }), page.getByText('10 MIN', { exact: true }), page.getByRole('button', { name: /^load/i })]);
        if (name === 'mc-lobby') marks.notReady = await boxes(page, [0, 1].map(i => page.getByText('NOT READY', { exact: true }).nth(i)));
      }
    },
    async () => {
      const page = await open(context, `${mc}/?mock&gallery=g`, 1280, 800);
      // This demo match is blue against red. Every other screen in the video is blue against yellow, so recolour it.
      await page.evaluate(() => {
        const red = 'rgb(255, 82, 82)';     // the red team of the demo (webapp/mc/src/mock/data.ts)
        let changed = 0;
        for (const e of document.querySelectorAll('*')) for (const k of ['color', 'backgroundColor', 'borderLeftColor']) {
          if (getComputedStyle(e)[k] === red) { e.style[k] = '#ffd23f'; changed++; }
        }
        if (!changed) throw new Error('The red team colour of the demo recap changed');
      });
      await shoot(page, out, 'mc-recap');
    },
    ...['live', 'live-hit', 'down', 'armed', 'kitted', 'kitted-ready', 'idle'].map(stage => async () => {
      const page = await open(context, `${hud}/?demo&stage=${stage}`, 891, 411);
      const got = await page.evaluate(() => ({ stage: window.brxDemo?.stage, settled: window.brxDemo?.settled }));
      if (got.stage !== stage || !got.settled) throw new Error(`HUD stage did not settle: ${JSON.stringify(got)}`);
      if (stage === 'idle') {
        await shoot(page, out, 'hud-scan');
        await page.evaluate(() => { window.brxDemoSync = { bound: true, pending: 0, drainedAt: 0 }; });   // the phone has scanned the code
        await page.clock.runFor(2500);
        await page.getByText('MC JOINED', { exact: true }).waitFor();
        marks.gun = (await boxes(page, [page.getByText('GUN-A-3D4F')]))[0];
      }
      await shoot(page, out, `hud-${stage}`);
    }),
    async () => {
      const page = await open(context, `${site}/manual/index.html`, 1280, 800);
      await shoot(page, out, 'manual-home');
      await page.locator('.doors').evaluate(el => { el.scrollIntoView(); scrollBy(0, -120); });
      await page.evaluate(() => document.querySelectorAll('[data-reveal]').forEach(e => e.classList.add('in')));
      await settle(page);
      marks.doors = await boxes(page, ['Hardware', 'Gameplay', 'Fix'].map(n => page.locator('.door', { has: page.locator('.t', { hasText: new RegExp(`^${n}$`) }) })));
      await shoot(page, out, 'manual-doors');
    },
    async () => {
      const page = await open(context, `${site}/manual/fix/index.html`, 860, 660);
      await page.getByRole('heading', { name: /Won.t fire/ }).first().evaluate(el => { el.scrollIntoView(); scrollBy(0, -112); });
      await settle(page);
      const steps = page.locator('h3:has-text("fire") + ol > li');
      marks.steps = await boxes(page, [0, 1, 2].map(i => steps.nth(i)));
      await shoot(page, out, 'manual-fix');
    },
  ];
  await Promise.all(jobs.map(j => j()));
  await context.close();
  return marks;
}
