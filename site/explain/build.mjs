// Render the explainer videos: speech, real screens, frames, then one MP4 and one poster per video.
// Usage: node site/explain/build.mjs [video id ...] [--stills] [--voice=af_heart]
// See README.md. Output: site/explain/out/ (git-ignored).
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serveStatic, closeServer } from '../shots.mjs';
import { sha256 } from '../lib/highlight.mjs';
import { explainerFiles } from '../lib/explain.mjs';
import { captureScreens } from './capture.mjs';
import { VIDEOS, brokenClaims, plain, transcript } from './scripts.mjs';

const exec = promisify(execFile);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.dirname(HERE), REPO = path.dirname(SITE), OUT = path.join(HERE, 'out');
const FPS = 30, PAGES = 2, MAX_BYTES = 6_000_000;
const LEAD = 0.5, GAP = 0.4, BIG_GAP = 0.8, TAIL = 2.2;     // silence around the lines, in seconds
const VOICE_DIR = process.env.EXPLAIN_VOICE_DIR || path.join(os.homedir(), '.local/share/brx-voice');
const FFMPEG = process.env.FFMPEG || 'ffmpeg', FFPROBE = process.env.FFPROBE || 'ffprobe';

const args = process.argv.slice(2);
const stills = args.includes('--stills');                   // three frames per line, no video: for a quick look
const voice = args.find(a => a.startsWith('--voice='))?.slice(8) || 'af_heart';
const ids = args.filter(a => !a.startsWith('--'));
for (const id of ids) if (!VIDEOS[id]) throw new Error(`Unknown video: ${id}. Use ${Object.keys(VIDEOS).join(', ')}`);
const wanted = ids.length ? ids : Object.keys(VIDEOS);

const ffmpeg = (...argv) => exec(FFMPEG, ['-v', 'error', '-y', ...argv]);

async function speak(id, dir) {
  const lines = VIDEOS[id].lines.map(([key, text, o]) => ({ id: key, text: o?.say || plain(text) }));
  await fs.writeFile(path.join(dir, 'lines.json'), JSON.stringify(lines));
  await exec(path.join(VOICE_DIR, 'venv/bin/python'), [path.join(HERE, 'narrate.py'), VOICE_DIR, path.join(dir, 'lines.json'), dir, voice]);
  const seconds = JSON.parse(await fs.readFile(path.join(dir, 'durations.json'), 'utf8'));
  const timing = { lines: {}, captions: [] };
  let t = LEAD;
  for (const [i, [key, text, o]] of VIDEOS[id].lines.entries()) {
    if (o?.big && i) t += BIG_GAP - GAP;
    const start = t, end = t + seconds[key], parts = text.split('|');
    timing.lines[key] = { start, end };
    // Captions share the line's time by length. The last one stays through the gap.
    const total = parts.join('').length;
    let c = start;
    for (const [n, part] of parts.entries()) {
      const next = n === parts.length - 1 ? end + 0.3 + (o?.hold || 0) : c + (part.length / total) * (end - start);
      if (!o?.big && !part.startsWith('^')) timing.captions.push({ text: part, start: c, end: next });
      c = next;
    }
    t = end + (o?.big ? BIG_GAP : GAP) + (o?.hold || 0);
  }
  timing.duration = Math.ceil((t - GAP + TAIL) * FPS) / FPS;
  // One mono track: each line at its start time, then even loudness for the web.
  const inputs = lines.flatMap(l => ['-i', path.join(dir, `${l.id}.wav`)]);
  const delays = lines.map((l, i) => `[${i}]aresample=48000,adelay=${Math.round(timing.lines[l.id].start * 1000)}[a${i}]`).join(';');
  await ffmpeg(...inputs, '-filter_complex',
    `${delays};${lines.map((_, i) => `[a${i}]`).join('')}amix=inputs=${lines.length}:normalize=0,apad=whole_dur=${timing.duration},loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000`,
    '-t', String(timing.duration), path.join(dir, 'voice.wav'));
  return timing;
}

async function render(browser, url, id, timing, dir) {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, colorScheme: 'dark' });
  const frames = stills
    ? Object.values(timing.lines).flatMap(l => [0.25, 0.6, 0.97].map(p => Math.round((l.start + p * (l.end - l.start)) * FPS)))
    : Array.from({ length: Math.round(timing.duration * FPS) }, (_, i) => i);
  const openStage = async () => {
    const page = await context.newPage();
    await page.goto(`${url}/explain/stage.html`);
    await page.waitForFunction(() => window.load);
    return page;
  };
  let next = 0;
  await Promise.all(Array.from({ length: PAGES }, async () => {
    const page = await openStage();
    await page.evaluate(([v, t]) => window.load(v, t), [id, timing]);
    while (next < frames.length) {
      const i = next++;
      await page.evaluate(t => window.seek(t), frames[i] / FPS);
      await page.screenshot({ path: path.join(dir, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 94 });
    }
  }));
  const page = await openStage();
  const [line, part] = VIDEOS[id].poster, { start, end } = timing.lines[line];
  await page.evaluate(async ([v, t, at]) => { await window.load(v, t); window.seek(at, false); }, [id, timing, start + part * (end - start)]);
  await page.screenshot({ path: path.join(dir, 'poster.jpg'), type: 'jpeg', quality: 94 });
  await context.close();
  return frames;
}

async function encode(id, timing, dir) {
  const files = explainerFiles(id);
  const mp4 = path.join(OUT, files.video), poster = path.join(OUT, files.poster);
  await ffmpeg('-framerate', String(FPS), '-i', path.join(dir, 'f%05d.jpg'), '-i', path.join(dir, 'voice.wav'),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-threads', '6', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', '-shortest', mp4);
  await ffmpeg('-i', path.join(dir, 'poster.jpg'), '-vf', 'scale=1280:-1', '-q:v', '4', poster);
  const probe = JSON.parse((await exec(FFPROBE, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', mp4])).stdout);
  const kinds = probe.streams.map(s => s.codec_name).sort().join();
  const bytes = (await fs.stat(mp4)).size;
  if (kinds !== 'aac,h264' || Math.abs(probe.format.duration - timing.duration) > 0.2) throw new Error(`Bad output ${mp4}: ${kinds} ${probe.format.duration}`);
  if (bytes > MAX_BYTES) throw new Error(`${mp4} is ${bytes} bytes, above ${MAX_BYTES}`);
  const hashes = {};
  for (const f of [mp4, poster]) hashes[path.basename(f)] = sha256(await fs.readFile(f));
  await fs.writeFile(path.join(OUT, files.record), `${JSON.stringify({
    files: hashes, title: VIDEOS[id].title, seconds: Math.round(timing.duration), transcript: transcript(id),
  }, null, 2)}\n`);
  return { id, seconds: timing.duration, bytes };
}

const broken = wanted.flatMap(id => brokenClaims(id, REPO));
if (broken.length) throw new Error(broken.join('\n'));
await fs.mkdir(OUT, { recursive: true });
const tmp = await fs.mkdtemp(path.join(OUT, 'tmp-'));
const servers = [];
const serve = async (root, label) => { const s = await serveStatic(root, 0, label); servers.push(s); return `http://127.0.0.1:${s.address().port}`; };
let browser;
try {
  await exec('node', ['build.mjs', '--without-explainers', '--out', path.join(tmp, 'site')], { cwd: SITE });
  // The stage reads the site's own CSS, fonts and photos, at the paths the deployed site uses.
  const root = path.join(tmp, 'root');
  await fs.mkdir(path.join(root, 'explain'), { recursive: true });
  for (const [name, target] of [['assets', 'assets'], ['fonts', 'public/fonts'], ['photos', 'photos']]) await fs.symlink(path.join(SITE, target), path.join(root, name));
  for (const f of ['stage.html', 'stage.mjs', 'scenes.mjs']) await fs.symlink(path.join(HERE, f), path.join(root, 'explain', f));
  browser = await chromium.launch();
  const [mc, hud, site, stage] = await Promise.all([serve(path.join(REPO, 'webapp/mc/dist'), 'Mission Control'), serve(path.join(REPO, 'app/www'), 'HUD'), serve(path.join(tmp, 'site'), 'site'), serve(root, 'stage')]);
  const marks = await captureScreens(browser, { mc, hud, site }, path.join(root, 'explain/screens'));
  for (const id of wanted) {
    const dir = path.join(tmp, id);
    await fs.mkdir(dir);
    const timing = { ...await speak(id, dir), marks };
    const frames = await render(browser, stage, id, timing, dir);
    if (stills) {
      const sheet = path.join(OUT, `stills-${id}.jpg`);
      await ffmpeg('-i', path.join(dir, 'f%05d.jpg'), '-vf', `scale=640:-1,tile=3x${Math.ceil(frames.length / 3)}`, '-frames:v', '1', sheet);
      console.log(`${id}: ${timing.duration.toFixed(1)} s, stills in ${sheet}`);
    } else console.log(JSON.stringify(await encode(id, timing, dir)));
  }
} finally {
  await browser?.close();
  await Promise.allSettled(servers.map(closeServer));
  await fs.rm(tmp, { recursive: true, force: true });
}
