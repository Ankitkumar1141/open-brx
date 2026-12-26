// Cloudflare runs this for the video files only (wrangler.toml); every other page is served as a plain file.
// Workers static assets ignore Range and send the whole file. Apple's player asks for bytes 0-1 first, and
// refuses the video when it gets more, so no video played in Safari or on an iPhone.

// The part of a `size`-byte file that a Range header asks for: [first, last], 'bad' (416), or null (send it all).
export function byteRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/i.exec((header || '').trim());
  if (!m || (!m[1] && !m[2])) return null;   // no range, several ranges, or not a range: the whole file is a valid answer
  const last = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  const first = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  if (m[1] && m[2] && Number(m[2]) < first) return null;
  return first >= size ? 'bad' : [first, last];
}

export default {
  async fetch(request, env) {
    const file = await env.ASSETS.fetch(request);
    if (request.method !== 'GET' || file.status !== 200) return file;
    const headers = new Headers(file.headers);
    headers.set('accept-ranges', 'bytes');
    const wanted = request.headers.get('range'), ifRange = request.headers.get('if-range');
    // no usable range, a weak or an old If-Range, or a compressed body: only the whole file is right
    if (!byteRange(wanted, Infinity) || headers.has('content-encoding') ||
        (ifRange && (ifRange.startsWith('W/') || ifRange !== headers.get('etag')))) return new Response(file.body, { status: 200, headers });
    // Cloudflare gives this script no file size, so read the file to learn it. A video here is a few MB.
    const bytes = await file.arrayBuffer(), size = bytes.byteLength;
    const range = byteRange(wanted, size);
    if (range === 'bad') {
      headers.set('content-range', `bytes */${size}`);
      headers.set('cache-control', 'no-store');   // a cache must never keep a refusal for the video
      headers.delete('content-length');
      headers.delete('etag');
      return new Response(null, { status: 416, headers });
    }
    const [first, last] = range;
    headers.set('content-range', `bytes ${first}-${last}/${size}`);
    headers.set('content-length', String(last - first + 1));
    return new Response(bytes.slice(first, last + 1), { status: 206, headers });
  },
};
