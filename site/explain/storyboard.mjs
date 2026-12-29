// Review page for the explainer videos: node site/explain/storyboard.mjs <new or empty folder>
// Builds the site into the folder and writes storyboard.html: the videos to play, and live crops of
// the pages that carry them.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { explainerFiles } from '../lib/explain.mjs';
import { reviewCopy } from '../lib/review-copy.mjs';

const SITE = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PAGES = { platform: ['platform/index.html', '../'], manual: ['manual/index.html', '../'], mcp: ['index.html', './'], host: ['docs/host/index.html', '../../'], setup: ['docs/host/index.html', '../../'], weapons: ['arsenal/index.html', '../'] };
const { out, media } = reviewCopy('site/explain/storyboard.mjs', Object.fromEntries(Object.values(PAGES)));
const record = id => JSON.parse(fs.readFileSync(path.join(SITE, 'media', explainerFiles(id).record), 'utf8'));

const clip = (id, name, place) => `<section data-frame="${id}"><h2>${id}: ${record(name).title}</h2><p>${place} ${record(name).seconds} seconds, with sound. Press play.</p>
<video controls playsinline preload="metadata" width="1120" height="630" poster="${media[explainerFiles(name).poster]}" src="${media[explainerFiles(name).video]}"></video></section>`;
const crop = (id, name, width, text, page = name) => `<section data-frame="${id}"><h2>${id}</h2><p>${text}</p>
<div class="clip" style="width:${width}px"><iframe data-video="explain-${name}." src="${PAGES[page][0]}" width="${width}" height="11000" scrolling="no"></iframe></div></section>`;

fs.writeFileSync(path.join(out, 'storyboard.html'), `<!doctype html>
<html lang="en-GB"><meta charset="utf-8"><title>Storyboard: explainer videos</title>
<style>
  body { margin: 0; padding: 24px; background: #070b10; color: #e8eef5; font: 16px/1.5 system-ui, sans-serif; }
  section { margin: 0 0 48px; } h2 { margin: 0; font-size: 18px; color: #39b4ff; } p { margin: 4px 0 12px; color: #a3b5c7; }
  video { display: block; max-width: 100%; height: auto; border: 1px solid #2c3d50; }
  .clip { position: relative; overflow: hidden; height: 300px; border: 1px solid #2c3d50; max-width: 100%; }
  iframe { position: absolute; left: 0; top: 0; border: 0; pointer-events: none; }
</style>
<h1 style="font-size:22px">Explainer videos</h1>
${clip('E1', 'platform', 'The platform, on the Platform page.')}
${clip('E2', 'manual', 'The manual, on the manual home page.')}
${clip('E3', 'mcp', 'brx-mcp, in its section on the home page.')}
${clip('E4', 'host', 'Hosting a match, in the Host a game day guide.')}
${clip('E6', 'setup', 'Setting up a game day, at the top of the Host a game day guide.')}
${clip('E5', 'weapons', 'The weapons, on the Arsenal page.')}
${crop('P1', 'platform', 1440, 'The Platform page on a desktop: the video opens the page, under the buttons.')}
${crop('P2', 'manual', 1440, 'The manual home page on a desktop: the video sits between the search box and the topics.')}
${crop('P3', 'mcp', 1440, 'The home page on a desktop: the video sits above the terminal in the brx-mcp section.')}
${crop('P4', 'platform', 390, 'The Platform page on a phone.')}
${crop('P5', 'host', 1440, 'The Host a game day guide on a desktop: the video opens the section about a game.')}
${crop('P6', 'weapons', 1440, 'The Arsenal page on a desktop: the video ends the section about hits.')}
${crop('P7', 'host', 390, 'The Host a game day guide on a phone.')}
${crop('P11', 'setup', 1440, 'The Host a game day guide on a desktop: the video opens the page.')}
${crop('P12', 'setup', 390, 'The Host a game day guide on a phone.')}
${crop('P8', 'platform', 1440, 'The home page on a desktop: "What is Open BRX?" opens the first section.', 'mcp')}
${crop('P9', 'platform', 390, 'The home page on a phone.', 'mcp')}
${crop('P10', 'manual', 390, 'The manual home page on a phone.')}
<script>
  const frames = [...document.querySelectorAll('iframe')];
  let left = frames.length;
  function place(f) {
    const d = f.contentDocument, fig = d?.querySelector('figure.explain:has(source[src*="' + f.dataset.video + '"])');
    if (f.dataset.placed || !fig || d.readyState !== 'complete') return;
    f.dataset.placed = '1';
    d.querySelectorAll('[data-reveal]').forEach(e => { e.style.transition = 'none'; e.classList.add('in'); });
    const video = fig.querySelector('video');
    video.style.outline = '2px solid #ffb02e'; video.style.outlineOffset = '4px';
    // The page keeps moving while its pictures load, so place the crop until it holds still.
    const settle = n => {
      const s = (fig.closest('section') || d.body).getBoundingClientRect(), r = fig.getBoundingClientRect();
      const top = Math.max(0, s.top, r.top - 420);
      f.style.top = -top + 'px';
      f.parentElement.style.height = r.bottom - top + 60 + 'px';
      if (n) setTimeout(settle, 200, n - 1);
      else { f.closest('section').dataset.ready = ''; if (--left === 0) document.documentElement.dataset.storyboardDone = ''; }
    };
    settle(8);
  }
  for (const f of frames) { f.addEventListener('load', () => place(f)); place(f); }
</script>
</html>`);
console.log(path.join(out, 'storyboard.html'));
