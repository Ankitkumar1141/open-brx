// The Cloudflare worker must answer a Range request with that part only: Apple's player refuses the video otherwise.
import fs from 'node:fs';
import { test, expect } from '@playwright/test';
import worker, { byteRange } from '../worker.mjs';

const FILE = '0123456789';
const get = (headers = {}, { method = 'GET', status = 200, etag = '"v1"', extra = {} } = {}) => worker.fetch(
  new Request('https://site.test/media/a.mp4', { method, headers }),
  { ASSETS: { fetch: async () => new Response(FILE, { status, headers: { 'content-type': 'video/mp4', etag, ...extra } }) } },
);

test('a range request gets that part, with its place in the file', async () => {
  for (const [range, text, place] of [['bytes=0-1', '01', '0-1'], ['bytes=4-', '456789', '4-9'], ['bytes=2-6', '23456', '2-6'], ['bytes=-3', '789', '7-9'],
    ['bytes=8-99', '89', '8-9'], ['bytes=-99', FILE, '0-9']]) {
    const r = await get({ range });
    expect([r.status, r.headers.get('content-range'), r.headers.get('content-length')], range).toEqual([206, `bytes ${place}/10`, String(text.length)]);
    expect(await r.text(), range).toBe(text);
    expect(r.headers.get('content-type')).toBe('video/mp4');
  }
});

test('a range past the end is refused with the size', async () => {
  for (const range of ['bytes=10-', 'bytes=-0', `bytes=${'9'.repeat(400)}-`]) {
    const r = await get({ range });
    expect([r.status, r.headers.get('content-range')], range).toEqual([416, 'bytes */10']);
    expect([r.headers.get('cache-control'), r.headers.get('etag')], range).toEqual(['no-store', null]);
  }
});

test('anything else gets the whole file and says that ranges work', async () => {
  for (const range of [undefined, 'bytes=0-1,4-5', 'bytes=5-2', 'bytes=-', 'bytes=a-b', 'lines=0-1', `bytes=${'0-1,'.repeat(5000)}`]) {
    const r = await get(range ? { range } : {});
    expect([r.status, r.headers.get('accept-ranges'), await r.text()], range).toEqual([200, 'bytes', FILE]);
  }
  expect((await get({ range: 'bytes=0-1', 'if-range': '"old"' })).status).toBe(200);
  expect((await get({ range: 'bytes=0-1', 'if-range': '"v1"' })).status).toBe(206);
  expect((await get({ range: 'bytes=0-1', 'if-range': 'W/"v1"' }, { etag: 'W/"v1"' })).status).toBe(200);
  expect((await get({ range: 'bytes=0-1' }, { extra: { 'content-encoding': 'gzip' } })).status).toBe(200);
  expect((await get({ range: 'bytes=0-1' }, { status: 404 })).status).toBe(404);
  const head = await get({ range: 'bytes=0-1' }, { method: 'HEAD' });
  expect([head.status, head.headers.get('content-range')]).toEqual([200, null]);
  expect(byteRange('bytes=0-0', 0)).toBe('bad');
});

test('Cloudflare sends the videos through the worker', () => {
  const toml = fs.readFileSync(new URL('../../wrangler.toml', import.meta.url), 'utf8');
  expect(toml).toContain('main = "site/worker.mjs"');
  expect(toml).toContain('run_worker_first = ["/media/*.mp4", "/media/*.webm"]');
});
