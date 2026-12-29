// The Wi-Fi join code and the printable join sheet, clicked in a real browser against a real python MC.
// Every code is decoded from the pixels on screen (jsQR), so a code that renders but says the wrong
// thing fails here.
//
//   node test/e2e/wifi-qr.mjs
//   MC_PORT=… MC_WS_PORT=… VITE_PORT=…     # move the ports
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MC_DIR, E2E_DIR, checker, chromium, newPage, ports, shot, snapshotShown, startMC, startVite } from './lib/mc-harness.mjs';

const SHOTS = path.join(E2E_DIR, 'shots', 'wifi-qr');
const HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'brx-wifi-qr-'));
const NAME = 'FIELD;DEMO, "é":\\1';
const PASSWORD = 'p;a,s:s"w\\rd';
const esc = v => v.replace(/[\\;,:"]/g, c => `\\${c}`);
const PAYLOAD = `WIFI:T:WPA;S:${esc(NAME)};P:${esc(PASSWORD)};;`;
const DOWNLOAD = 'https://open-brx.iamrossi.workers.dev/download/';

const c = checker();
const errors = [];
const step = name => { c.step = name; console.log(`\n[${name}]`); };

/** Read the code off the pixels of the image box as the page draws it, with no white added around it. `quiet` is
 *  the narrowest white margin in modules, measured against the finder square at the top left. */
const read = async (pg, testid) => {
  if (!await pg.evaluate(() => !!window.jsQR)) await pg.addScriptTag({ path: path.join(MC_DIR, 'node_modules/jsqr/dist/jsQR.js') });
  const png = (await pg.getByTestId(testid).screenshot()).toString('base64');
  return pg.evaluate(async src => {
    const img = new Image(); img.src = src; await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.width; canvas.height = img.height;
    const g = canvas.getContext('2d'); g.drawImage(img, 0, 0);
    const { data, width, height } = g.getImageData(0, 0, img.width, img.height);
    const code = window.jsQR(data, width, height);
    const dark = (x, y) => data[(y * width + x) * 4] < 128;
    let left = width, top = height, right = -1, bottom = -1;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (dark(x, y)) {
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    let run = 0;
    while (left + run < width && dark(left + run, top)) run++;
    return { text: code ? new TextDecoder().decode(new Uint8Array(code.binaryData)) : null,
      quiet: Math.min(left, top, width - 1 - right, height - 1 - bottom) / (run / 7) };
  }, `data:image/png;base64,${png}`);
};
const decode = async (pg, testid) => (await read(pg, testid)).text;

let mc, vite, browser;
try {
  const p = await ports();
  mc = await startMC({ port: p.mc, wsPort: p.ws, home: HOME });
  vite = await startVite({ port: p.vite, mcPort: p.mc });
  browser = await chromium.launch();
  const pg = await newPage(browser, { width: 1280, height: 900 }, errors, () => c.step);
  await pg.goto(`${vite.base}/#muster`);
  await c.until(() => snapshotShown(pg), 15000, 'the first snapshot');
  const stepOne = pg.getByTestId('wifi-step');
  const panel = pg.getByTestId('field-wifi-panel');
  const count = testid => pg.getByTestId(testid).count();

  step('nothing saved');
  await c.until(() => stepOne.getByText('SET UP FIELD WI-FI').count(), 8000, 'the set-up button');
  c.expect(await stepOne.getByRole('button').count() === 1, 'step 1 shows one button');
  c.expect(await count('wifi-qr') === 0, 'and no code');
  await shot(pg, SHOTS, '01-none');

  step('save in the window');
  // Hold the window's first read: a name typed before it answers was overwritten by it.
  let release; const held = new Promise(r => { release = r; });
  await pg.route('**/api/field_wifi', async r => { await held; await r.continue(); });
  await stepOne.getByText('SET UP FIELD WI-FI').click();
  await c.until(() => panel.count(), 8000, 'the window');
  c.expect(!await panel.getByLabel('Wi-Fi name').isEditable(), 'the name field waits for the saved one');
  c.expect(await panel.getByText('SAVE', { exact: true }).isDisabled(), 'and so does SAVE');
  release();
  await c.until(() => panel.getByLabel('Wi-Fi name').isEditable(), 8000, 'the fields after the load');
  await pg.unroute('**/api/field_wifi');
  await panel.getByLabel('Wi-Fi name').fill(NAME);
  await panel.getByLabel('Wi-Fi password').fill(PASSWORD);
  await panel.getByText('SAVE', { exact: true }).click();
  await c.until(() => panel.getByText('SHOW WI-FI CODE').count(), 8000, 'SHOW in the window');
  c.expect(await count('wifi-qr') === 0, 'the code stays hidden after SAVE');
  await panel.getByText('PRINT JOIN SHEET').click();
  await c.until(() => count('sheet-wifi-qr'), 8000, 'the sheet from the window');
  c.expect(await decode(pg, 'sheet-wifi-qr') === PAYLOAD, 'it prints without a SHOW');
  c.expect(await count('wifi-qr') === 0, 'and the console still hides the code');
  await pg.keyboard.press('Escape');
  await c.until(async () => await count('join-sheet') === 0, 8000, 'Escape to close the sheet');
  c.expect(await panel.count() === 1, 'Escape leaves the window open');
  await panel.getByText('SHOW WI-FI CODE').click();
  await c.until(() => panel.getByTestId('wifi-qr').count(), 8000, 'the code in the window');
  c.expect(await decode(pg, 'wifi-qr') === PAYLOAD, 'the window code reads as the escaped payload');
  await panel.getByLabel('Close').click();

  step('show and hide in the armory');
  await c.until(() => stepOne.getByText('SHOW WI-FI CODE').count(), 8000, 'SHOW in step 1');
  c.expect((await stepOne.getByTestId('wifi-name').textContent()) === NAME, 'step 1 names the network');
  c.expect(await count('wifi-qr') === 0, 'hidden until SHOW');
  c.expect(!(await pg.content()).includes(PASSWORD), 'the password is not on the page');
  await shot(pg, SHOTS, '02-hidden');
  await stepOne.getByText('SHOW WI-FI CODE').click();
  await c.until(() => count('wifi-qr'), 8000, 'the code');
  c.expect(await decode(pg, 'wifi-qr') === PAYLOAD, 'the armory code reads as the escaped payload');
  await shot(pg, SHOTS, '03-shown');
  await stepOne.getByText('HIDE', { exact: true }).click();
  await c.until(async () => await count('wifi-qr') === 0, 8000, 'HIDE to remove the code');

  step('print sheet');
  await stepOne.getByText('PRINT SHEET').click();   // while the code is hidden
  await c.until(() => count('sheet-app-qr'), 8000, 'the sheet');
  c.expect(await decode(pg, 'sheet-wifi-qr') === PAYLOAD, 'sheet step 2 is the Wi-Fi code');
  c.expect(await decode(pg, 'sheet-app-qr') === DOWNLOAD, 'sheet step 1 is the public download page');
  for (const id of ['sheet-app-qr', 'sheet-wifi-qr']) {
    const { quiet } = await read(pg, id);
    c.expect(quiet >= 3.8, `${id} has 4 modules of white inside its image (${quiet.toFixed(1)})`);
  }
  const sheet = pg.getByTestId('join-sheet');
  c.expect(await sheet.locator('img').count() === 2, 'two codes only: no Mission Control join code');
  const words = await sheet.innerText();
  c.expect(words.includes(NAME) && !words.includes(PASSWORD), 'the sheet prints the name, not the password');
  c.expect(words.indexOf('1. GET THE APP') >= 0 && words.indexOf('1. GET THE APP') < words.indexOf('2. JOIN THE WI-FI')
    && words.indexOf('2. JOIN THE WI-FI') < words.indexOf('3. OPEN THE APP'), 'app first, then Wi-Fi, then open it');
  c.expect(words.includes('It finds the game by itself.') && !words.includes('Open Open'), 'step 3 is text');
  c.expect(words.includes('Already have Open BRX? Skip to step 2.') && words.includes('open-brx.iamrossi.workers.dev/download')
    && !/https:|android|iphone|needs the internet/i.test(words), 'the short address, and nothing that goes out of date');
  const [app, wifi, band] = await Promise.all([pg.getByTestId('sheet-app-qr').boundingBox(), pg.getByTestId('sheet-wifi-qr').boundingBox(),
    pg.getByTestId('sheet-step-3').boundingBox()]);
  c.expect(Math.abs(app.y - wifi.y) < 1 && Math.abs(app.width - wifi.width) < 1 && app.width > 300 && app.x + app.width < wifi.x,
    `two large codes of one size, side by side (${app.width} and ${wifi.width})`);
  c.expect(band.y > app.y + app.height && band.x <= app.x && band.x + band.width >= wifi.x + wifi.width, 'step 3 is a band across both');
  await shot(pg, SHOTS, '04-sheet');
  // every @page rule is a named one, so a Recap or other print keeps the browser's own margins and orientation
  const pageRules = await pg.evaluate(() => {
    const walk = rules => [...rules].flatMap(r => r instanceof CSSPageRule ? [r.selectorText] : r.cssRules ? walk(r.cssRules) : []);
    return [...document.styleSheets].flatMap(s => walk(s.cssRules));
  });
  c.expect(pageRules.length === 1 && pageRules[0] === 'join-sheet', `the sheet's page rule is its own (${JSON.stringify(pageRules)})`);
  await pg.emulateMedia({ media: 'print' });
  c.expect(!await pg.locator('#root').isVisible(), 'print hides the console');
  c.expect(!await sheet.getByText('CLOSE', { exact: true }).isVisible(), 'print hides the buttons');
  for (const format of ['A4', 'Letter']) {
    const pdf = (await pg.pdf({ format, preferCSSPageSize: false })).toString('latin1');
    const pages = (pdf.match(/\/Type\s*\/Page\b/g) || []).length;
    c.expect(pages === 1, `the sheet prints on one ${format} page (${pages})`);
  }
  await pg.emulateMedia({ media: null });
  await pg.keyboard.press('Escape');
  await c.until(async () => await count('join-sheet') === 0, 8000, 'Escape to close the sheet');

  step('a new name needs its password');
  await pg.locator('button[title="Menu"]').click();
  await pg.locator('[role="menu"]').getByText('Field Wi-Fi').click();
  await c.until(async () => await panel.getByLabel('Wi-Fi name').inputValue() === NAME, 8000, 'the saved name');
  await panel.getByLabel('Wi-Fi name').fill('FIELD-DEMO');
  await panel.getByText('SAVE', { exact: true }).click();
  await c.until(() => panel.getByRole('alert').count(), 8000, 'the refusal');
  c.expect((await panel.getByRole('alert').innerText()).includes('Type the password'), 'it asks for the password');
  const kept = await (await fetch(`${mc.base}/api/field_wifi`)).json();
  c.expect(kept.ssid === NAME, 'nothing was saved');
  await shot(pg, SHOTS, '05-renamed');
  await panel.getByLabel('NO PASSWORD (OPEN NETWORK)').check();
  await panel.getByText('SAVE', { exact: true }).click();
  await c.until(() => panel.getByText('SAVED · OPEN NETWORK').count(), 8000, 'the open network');
  await panel.getByLabel('Close').click();
  await c.until(() => stepOne.getByText('OPEN NETWORK, NO PASSWORD').count(), 8000, 'step 1 to follow the window');
  c.expect(await count('wifi-qr') === 0, 'a saved change hides the code again');
  await stepOne.getByText('SHOW WI-FI CODE').click();
  await c.until(() => count('wifi-qr'), 8000, 'the code');
  c.expect(await decode(pg, 'wifi-qr') === 'WIFI:T:nopass;S:FIELD-DEMO;;', 'the open network code');

  step('older MC');
  const old = await newPage(browser, { width: 393, height: 830 }, [], () => c.step);
  await old.route('**/api/field_wifi/qr', r => r.fulfill({ status: 404, contentType: 'text/plain', body: 'Not Found' }));
  await old.goto(`${vite.base}/#muster`);
  await c.until(() => snapshotShown(old), 15000, 'the first snapshot');
  await old.getByTestId('wifi-step').getByText('SHOW WI-FI CODE').click();
  await c.until(() => old.locator('[data-alert="armory-wifi-qr-older"]').count(), 8000, 'the older-MC chip');
  c.expect(await old.getByTestId('wifi-qr').count() === 0, 'no code, and the screen stays up');
  const box = await old.getByTestId('wifi-step').boundingBox();
  c.expect(box.x >= 0 && box.x + box.width <= 393, 'step 1 fits a phone width');
  await shot(old, SHOTS, '06-older');

  step('page errors');
  c.expect(!errors.length, `no console or page errors ${errors.join(' | ')}`);
} catch (e) {
  c.expect(false, e.stack || String(e));
} finally {
  await browser?.close();
  await vite?.stop();
  await mc?.stop();
  fs.rmSync(HOME, { recursive: true, force: true });
}
process.exit(c.done());
