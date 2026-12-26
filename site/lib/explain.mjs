// The three explainer videos' files and records, site/media/explain-<id>.*. site/explain/build.mjs writes them.
import fs from 'node:fs';
import path from 'node:path';
import { sha256 } from './highlight.mjs';
import { VIDEOS } from '../explain/scripts.mjs';

export const EXPLAINERS = Object.keys(VIDEOS);
export const explainerFiles = id => ({ video: `explain-${id}.mp4`, poster: `explain-${id}-poster.jpg`, record: `explain-${id}.json` });

// Each video's title, length and transcript, and every reason its files are not one render.
export function explainers(dir) {
  const videos = {}, problems = [];
  for (const id of EXPLAINERS) {
    const fix = `copy explain-${id}.* from site/explain/out (site/explain/README.md)`;
    const files = explainerFiles(id);
    try {
      const record = JSON.parse(fs.readFileSync(path.join(dir, files.record), 'utf8'));
      for (const f of [files.video, files.poster]) {
        if (record.files[f] !== sha256(fs.readFileSync(path.join(dir, f)))) throw new Error(`${f} is from another render`);
      }
      if (!record.title || !Number.isInteger(record.seconds) || !Array.isArray(record.transcript) || !record.transcript.length) throw new Error('title, seconds or transcript is missing');
      videos[id] = record;
    } catch (e) { problems.push(`site/media/explain-${id}: ${e.message}: ${fix}`); }
  }
  return { videos, problems };
}
