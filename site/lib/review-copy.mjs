// The first half of a storyboard script (site/video, site/explain): build the site into the folder named on
// the command line, as a copy that is served from a folder, not a domain root.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

// `pages` maps each page the storyboard frames to its path back to the folder root. Returns the folder
// and the built media files by their names without the content hash.
export function reviewCopy(script, pages) {
  if (!process.argv[2]) throw new Error(`usage: node ${script} <out folder>`);
  const out = path.resolve(process.argv[2]);
  // Delete only an earlier storyboard: a mistyped path (the repo root, say) must not lose work.
  if (fs.existsSync(out) && fs.readdirSync(out).length && !fs.existsSync(path.join(out, 'storyboard.html'))) {
    throw new Error(`${out} is not empty and holds no storyboard.html. Give a new or empty folder.`);
  }
  fs.rmSync(out, { recursive: true, force: true });
  execFileSync('node', ['build.mjs', '--out', out], { cwd: SITE, stdio: 'inherit' });

  // Root paths to relative; the CSS sits one folder down.
  for (const [file, up] of Object.entries(pages)) {
    const p = path.join(out, file);
    fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/((?:href|src|poster|data-src)=")\/(?!\/)/g, `$1${up}`).replace(/url\('\//g, `url('${up}`));
  }
  for (const f of fs.readdirSync(path.join(out, 'assets')).filter(f => f.endsWith('.css'))) {
    const p = path.join(out, 'assets', f);
    fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/url\(\//g, 'url(../'));
  }
  const media = Object.fromEntries(fs.readdirSync(path.join(out, 'media')).map(f => [f.replace(/\.[0-9a-f]{10}\./, '.'), `media/${f}`]));
  return { out, media };
}
