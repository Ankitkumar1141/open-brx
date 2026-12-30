#!/usr/bin/env node
// The launch page's pictures: small crops of the real phone screen and the real Mission Control, in their demo modes.
// They are committed in site/launch/img (the build hashes them as /launch-img/...). Run it by hand when a screen changes:
//   node site/launch/shots.mjs [name ...]     (needs app/www and webapp/mc/dist: `npm run build` in app/ and webapp/mc/)
// It is not in the site-shots job on purpose: the crops are many, and a re-capture on every push would grow the repo.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startStaticServer } from '../../scripts/lib/static-server.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), repo = path.join(here, '../..');
const { chromium } = createRequire(path.join(here, '../package.json'))('playwright');
const OUT = path.join(here, 'img');
const only = new Set(process.argv.slice(2));
const wanted = name => !only.size || only.has(name);

// crops of the 891 x 411 phone screen, all 16:9
const box = (x, y, w) => ({ x, y, width: w, height: Math.round(w * 9 / 16) });
const LEFT = box(0, 186, 400), RIGHT = box(491, 186, 400), RIGHT_WIDE = box(300, 79, 591);
const TOP = box(265, 56, 360), TOP_LEFT = box(0, 10, 360), TOP_RIGHT = box(531, 10, 360);
const MID = box(190, 66, 512), CORNER = box(640, 250, 251), FIST = box(550, 222, 336), MID_LOW = box(285, 231, 320), HEAD = box(165, 0, 560), FULL = null;

/** [name, stage, wait in ms after load, crop, query]. The countdown to go-live takes about 1.5 s of the wait. */
const HUD = [
  ['scan', 'idle', 1800, FULL], ['briefing', 'briefing', 1800, FULL],
  ['primary', 'loadout-primary', 1800, FULL], ['perk', 'loadout-perk', 1800, FULL], ['voices', 'kitted-voice-grid', 1800, FULL],
  ['tryout', 'tryout', 1800, FULL], ['ready', 'kitted-ready', 1800, FULL], ['countdown', 'armed', 1800, FULL],
  ['live', 'live-fired', 6000, FULL], ['night', 'live-fired', 6000, FULL, '&night'],
  ['hit', 'live-shields-hit', 3400, box(245, 120, 400)], ['low-health', 'live-lowhp', 3700, LEFT], ['low-ammo', 'live-lowammo', 3700, RIGHT],
  ['poison', 'live-poison', 3700, box(0, 160, 446)], ['overheat', 'live-overheat', 3700, RIGHT_WIDE], ['recoil', 'live-recoil-kill', 3700, MID],
  ['reload', 'live-reload-overrun', 3700, MID], ['reload-failed', 'live-reload-failed', 6500, RIGHT],
  ['swap', 'live-switch', 3700, box(150, 50, 591)], ['swap-done', 'live-switch-perk', 3700, MID],
  ['charge-low', 'live-charge-low', 3700, box(491, 168, 400)],
  ['shield', 'live-shields-full', 3700, HEAD], ['shield-hit', 'live-shields-hit', 3700, HEAD], ['shield-broken', 'live-shields-broken', 3700, HEAD],
  ['overshield', 'live-pu-overshield', 8500, HEAD],
  ['down', 'down-full', 3700, FULL], ['down-poison', 'down-poisoned', 4400, box(0, 60, 400)], ['down-lost', 'down-pu-held', 5500, box(0, 56, 400)],
  ['station-find', 'down-find-presence', 3700, box(451, 80, 400)], ['station-close', 'down-approach', 3700, box(451, 80, 400)], ['station-hold', 'down-at', 3700, box(451, 80, 400)],
  ['redeploy', 'redeploy', 5500, FULL],
  ['kill', 'live-kill', 3700, TOP], ['kill-ir', 'live-callout-named', 3700, TOP], ['medal', 'live-medals', 3700, TOP], ['spree', 'live-spree', 5900, FULL],
  ['beat-down', 'live-kill-beat-down', 3700, TOP], ['killjoy', 'live-kill-killjoy', 3700, TOP],
  ['mate-down', 'live-callout-teammate', 3700, TOP_LEFT], ['mate-kill', 'live-callout-by', 3700, TOP_LEFT], ['item-up', 'live-pu-spawn', 3700, TOP_LEFT],
  ['lead', 'live-announcer', 3700, TOP_RIGHT], ['hill-won', 'live-hill-captured', 3700, TOP_RIGHT], ['hill-lost', 'live-hill-lost', 3700, TOP_RIGHT], ['hill-start', 'live-hill-capture-enemy', 3700, TOP_RIGHT],
  ['closer', 'live-pu-approach', 3700, MID_LOW], ['hold', 'live-shields-os', 3700, MID_LOW], ['rockets', 'live-pu-rockets', 5500, MID],
  ['result', 'result-win-team', 3700, FULL], ['players', 'result-players', 3700, FULL], ['awards', 'result-awards', 3700, FULL], ['history', 'history', 3700, FULL],
  ['sync', 'result-pending', 5000, FULL], ['no-gun', 'live-nogun', 3700, FULL], ['resync', 'resync', 5500, FULL],
];

const save = async (page, name, opts = {}) => page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 72, ...opts });

async function hud(browser, base) {
  const jobs = HUD.filter(([n]) => wanted(n));
  const worker = async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) {
      const [name, stage, wait, clip, q = ''] = j;
      const page = await browser.newPage({ viewport: { width: 891, height: 411 }, deviceScaleFactor: clip ? 2 : 1.5 });
      await page.goto(`${base}/?demo&stage=${stage}${q}`);
      await page.waitForTimeout(wait);
      // the two corner buttons are not what a crop is about
      if (clip) await page.addStyleTag({ content: '#skin,#info{visibility:hidden!important}' });
      await save(page, name, clip ? { clip } : {});   // FULL is the whole viewport
      await page.close();
    }
  };
  await Promise.all([1, 2, 3, 4].map(worker));
}

/** Two cues that last under half a second: hold the animation in the middle, then take the picture. */
async function cues(browser, base) {
  for (const [name, stage, want, clip] of [
    ['ready-shine', 'live-pu-rockets', f => f.dataset.cool === 'ready', CORNER],
    ['ready-dim', 'live-pu-rockets', f => f.dataset.cool === 'on', CORNER],
    ['melee-shine', 'live-melee-swing', f => f.dataset.melee === 'ready', FIST],
    ['melee-dim', 'live-melee-swing', f => f.dataset.melee === 'cool', FIST],
  ].filter(([n]) => wanted(n))) {
    const page = await browser.newPage({ viewport: { width: 891, height: 411 }, deviceScaleFactor: 3 });
    await page.addInitScript(src => {
      const hit = eval(src);
      const t = setInterval(() => {
        const f = document.getElementById('frame');
        if (!f || !hit(f) || window.__held) return;
        const run = document.getAnimations().filter(a => /shine/.test(a.animationName || ''));
        if (/ready/.test(src) && !run.length) return;
        for (const a of run) { a.pause(); a.currentTime = a.effect.getTiming().duration * 0.45; }
        window.__held = true; clearInterval(t);
        // keep the state on the frame while the picture is taken
        const keep = { ...f.dataset };
        new MutationObserver(() => { for (const k of ['cool', 'melee']) if (keep[k] && f.dataset[k] !== keep[k]) f.dataset[k] = keep[k]; }).observe(f, { attributes: true });
      }, 4);
    }, `(${want})`);
    await page.goto(`${base}/?demo&stage=${stage}`);
    if (/^ready/.test(name)) { await page.waitForTimeout(8500); await page.evaluate(() => window.brxDemo.fire(1)); }
    await page.waitForFunction(() => window.__held, null, { timeout: 20000 });
    await page.waitForTimeout(/dim/.test(name) ? 350 : 60);
    await save(page, name, { clip });
    await page.close();
  }
}

/** A spare phone as a station, in play: Mission Control has armed it, so it shows its full-screen game view. */
async function stations(browser, base) {
  const rockets = { kind: 'weapon', name: 'ROCKETS', weapon_id: 'rocket_launcher', charges: 2, spawn_every_s: 60 };
  for (const [name, cfg] of [
    ['st-hill', { kind: 'control', team: 255, id: 1, mode: 'domination', letter: 'A' }],
    ['st-respawn', { kind: 'respawn', team: 1, id: 2 }],
    ['st-powerup', { kind: 'powerup', team: 255, id: 3, item: rockets }],
  ].filter(([n]) => wanted(n))) {
    const page = await browser.newPage({ viewport: { width: 590, height: 600 } });
    await page.goto(`${base}/utility.html?stage`);
    await page.waitForFunction(() => window.brxUtilityFake);
    await page.evaluate(c => {
      const near = window.brxUtilityFake.find(f => f.team === 1);   // one blue player, and nobody else in range
      window.brxUtilityFake.splice(0, Infinity, near);
      return window.brxUtility.applyStationConfig({ threshold: -74, game: 3, valid_ids: [1, 2, 3], ...c });
    }, cfg);
    if (cfg.kind === 'control') await page.waitForFunction(() => window.brxUtility.point.owner === 1, null, { timeout: 60000 });
    if (cfg.kind === 'powerup') await page.evaluate(() => { const { pu, render } = window.brxUtility; pu.available = true; render(); });
    await page.waitForTimeout(2500);
    await page.addStyleTag({ content: '#info{visibility:hidden!important}' });
    await save(page, name, { clip: { x: 0, y: 22, width: 590, height: 578 } });
    await page.close();
  }
}

async function missionControl(browser, base) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.25 });
  const tab = async t => { await page.getByText(t, { exact: true }).first().click(); await page.waitForTimeout(900); };
  const press = async re => { await page.locator('button:visible').filter({ hasText: re }).first().click({ timeout: 8000 }); await page.waitForTimeout(700); };
  const shoot = async (name, clip, opts) => { if (wanted(name)) await save(page, name, { quality: 68, ...(clip ? { clip } : {}), ...opts }); };
  await page.clock.install();   // the match clock can then jump forward
  await page.goto(`${base}/?mock&allgreen=1`);
  await page.waitForTimeout(1500);
  await shoot('mc-ready');
  await press(/SHOW QR/); await shoot('mc-qr', { x: 34, y: 545, width: 360, height: 400 }, { fullPage: true });
  await press(/HARDWARE READY/); await shoot('mc-play');
  await tab('KIT'); await shoot('mc-kit');
  await tab('LOBBY'); await shoot('mc-lobby');
  for (const re of [/^SABLE/, /^DRIFT/, /PUSH CONFIG/]) await press(re).catch(() => {});
  await page.waitForTimeout(6000); await shoot('mc-prearm');
  await press(/ARM COUNTDOWN/); await page.clock.runFor(2000); await shoot('mc-armed');
  // play on for four minutes of the demo's own kills
  await page.clock.runFor(35000); await page.clock.runFor(240000); await page.waitForTimeout(500); await shoot('mc-live');
  if (wanted('mc-board')) { await page.evaluate(() => { location.hash = '#spectate'; }); await page.clock.runFor(1500); await page.waitForTimeout(400); await shoot('mc-board'); }
  // to the end of the match, then finalise it, for the full sheet
  if (wanted('mc-recap')) {
    await page.evaluate(() => { location.hash = ''; }); await page.clock.runFor(400000); await press(/^FINALISE/); await press(/TAP AGAIN/); await page.clock.runFor(3000); await page.waitForTimeout(500); 
    // the mock has a station of a mode that is not offered yet: leave its block out
    await page.evaluate(() => { let e = [...document.querySelectorAll('*')].find(x => !x.children.length && /WHAT THE FIELD ITEMS REPORTED/i.test(x.textContent)); while (e && !/EXTRACTION/.test(e.textContent)) e = e.parentElement; if (e) e.style.display = 'none'; });
    await shoot('mc-recap', { x: 0, y: 0, width: 1280, height: 590 });
  }
  await page.close();
  if (wanted('mc-backhaul')) {
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.25 });
    await p.goto(`${base}/?mock&allgreen=1&fullcoverage=1`); await p.waitForTimeout(1500);
    await p.locator('button:visible').filter({ hasText: /ENABLE BACKHAUL/ }).first().click(); await p.waitForTimeout(6000);
    await save(p, 'mc-backhaul', { quality: 68, clip: { x: 0, y: 0, width: 1280, height: 590 } }); await p.close();
  }
}

fs.mkdirSync(OUT, { recursive: true });
const need = (dir, how) => { if (!fs.existsSync(path.join(dir, 'index.html'))) throw new Error(`${dir} is missing: ${how}`); return dir; };
const wwwDir = need(path.join(repo, 'app/www'), 'npm run build in app/');
const mcDir = need(process.env.MC_DIST || path.join(repo, 'webapp/mc/dist'), 'npm run build in webapp/mc/');
const www = await startStaticServer(wwwDir, { host: '127.0.0.1', decodePath: true });
const mc = await startStaticServer(mcDir, { host: '127.0.0.1', decodePath: true });
const browser = await chromium.launch();
try {
  const phone = `http://127.0.0.1:${www.port}`;
  await hud(browser, phone);
  await cues(browser, phone);
  await stations(browser, phone);
  await missionControl(browser, `http://127.0.0.1:${mc.port}`);
} finally { await browser.close(); await www.close(); await mc.close(); }
const files = fs.readdirSync(OUT);
console.log(`${files.length} pictures, ${Math.round(files.reduce((n, f) => n + fs.statSync(path.join(OUT, f)).size, 0) / 1024)} KB`);
