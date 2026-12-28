// What search engines and AI tools read: titles, descriptions, share cards, JSON-LD, the sitemap, response headers and
// llms.txt. Every page in the sitemap gets the same checks, so a new page cannot ship without its tags.
import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, questions } from '../lib/seo.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const WEB = path.join(REPO, 'webapp');
const SITE = 'https://open-brx.iamrossi.workers.dev';
const read = f => fs.readFileSync(path.join(WEB, f), 'utf8');
const manifest = () => JSON.parse(read('.site-manifest.json'));
const urls = () => Object.keys(manifest().layouts);

// The tags as a browser parses them, so an escaping fault shows up here too.
const tags = page => page.evaluate(() => {
  const all = sel => [...document.querySelectorAll(sel)];
  const meta = {};
  for (const m of all('meta[name], meta[property]')) (meta[m.getAttribute('name') || m.getAttribute('property')] ??= []).push(m.content);
  return {
    title: document.title, meta,
    canonical: all('link[rel="canonical"]').map(l => l.getAttribute('href')),
    twin: all('link[rel="alternate"][type="text/markdown"]').map(l => l.getAttribute('href')),
    ld: all('script[type="application/ld+json"]').map(s => JSON.parse(s.textContent)),
    hrefs: all('a[href^="/"]').map(a => a.getAttribute('href')),
    levels: all('h1, h2, h3, h4, h5, h6').map(h => +h.tagName[1]),
    noAlt: all('img').filter(i => !i.getAttribute('alt')).map(i => i.src),
  };
});
const nodes = (t, type) => t.ld.flatMap(d => d['@graph']).filter(n => n['@type'] === type);

test('every page has its own title, description, share card and structured data', async ({ page }) => {
  await page.route(/\.(mp4|webm|jpg|js|woff2)$/, r => r.abort());   // only the markup is read here
  const titles = new Map(), descs = new Map(), slugs = urls();
  expect(slugs.length).toBeGreaterThan(20);
  for (const u of slugs) {
    await page.goto(u, { waitUntil: 'domcontentloaded' });
    const t = await tags(page), one = name => { expect(t.meta[name], `${u}: ${name}`).toHaveLength(1); return t.meta[name][0]; };
    const desc = one('description');
    expect(t.title.length, `${u}: title "${t.title}"`).toBeGreaterThanOrEqual(15);
    expect(t.title.length, `${u}: title "${t.title}"`).toBeLessThanOrEqual(60);
    expect(t.title, `${u}: the title does not name the site`).toContain('Open BRX');
    expect(desc.length, `${u}: description "${desc}"`).toBeGreaterThanOrEqual(60);
    expect(desc.length, `${u}: description "${desc}"`).toBeLessThanOrEqual(160);
    expect(desc, `${u}: the description is not plain sentences`).toMatch(/^[A-Z][^*`[\]—]*\.$/);
    for (const [seen, v] of [[titles, t.title], [descs, desc]]) {
      expect(seen.get(v), `${u} repeats "${v}"`).toBeUndefined();
      seen.set(v, u);
    }
    expect(t.canonical, u).toEqual([SITE + u]);
    expect(t.twin, u).toHaveLength(1);
    expect(fs.existsSync(path.join(WEB, t.twin[0])), `${u}: ${t.twin[0]} is missing`).toBe(true);
    expect(t.meta.robots, `${u} is hidden from search`).toBeUndefined();

    expect(one('og:title')).toBe(t.title);
    expect(one('og:description')).toBe(desc);
    expect(one('og:url')).toBe(SITE + u);
    expect([one('og:type'), one('og:site_name'), one('twitter:card')]).toEqual(['website', 'Open BRX', 'summary_large_image']);
    expect(one('og:image:alt').length).toBeGreaterThan(20);
    const image = one('og:image');
    expect(image.startsWith(`${SITE}/photos/`), `${u}: ${image}`).toBe(true);
    expect(fs.existsSync(path.join(WEB, image.slice(SITE.length))), `${u}: ${image} is missing`).toBe(true);
    expect([one('og:image:width'), one('og:image:height')]).toEqual(['1200', '630']);

    expect(t.ld, `${u}: structured data`).toHaveLength(1);
    expect(t.ld[0]['@context']).toBe('https://schema.org');
    if (u !== '/') {
      const [crumbs] = nodes(t, 'BreadcrumbList');
      expect(crumbs, `${u} has no breadcrumb trail`).toBeTruthy();
      const items = crumbs.itemListElement;
      expect(items.map(i => i.position), u).toEqual(items.map((_, i) => i + 1));
      expect([items[0].item, items.at(-1).item], u).toEqual([`${SITE}/`, SITE + u]);
      for (const i of items) expect(slugs, `${u}: ${i.name}`).toContain(i.item.slice(SITE.length));
    }

    expect(t.levels.filter((l, i) => l > (t.levels[i - 1] || 0) + 1), `${u} skips a heading level`).toEqual([]);
    expect(t.noAlt, `${u} has an image with no alt text`).toEqual([]);
    // /docs/install answers with a redirect to /docs/install/
    expect(t.hrefs.filter(h => slugs.includes(h.replace(/[?#].*/, '') + '/')), `${u} links to a redirect`).toEqual([]);
  }
});

test('a page two levels down names its section in the trail', async ({ page }) => {
  await page.goto('/docs/install/');
  expect(nodes(await tags(page), 'BreadcrumbList')[0].itemListElement.map(i => i.name)).toEqual(['Open BRX', 'Platform docs', 'Install']);
});

test('every icon that a page names is there, for browsers, search and a phone home screen', async ({ page, request }) => {
  await page.goto('/faq/', { waitUntil: 'domcontentloaded' });
  const icons = await page.locator('head link[rel="icon"], head link[rel="apple-touch-icon"]').evaluateAll(ls => ls.map(l => l.getAttribute('href')));
  expect(icons).toEqual(['/favicon.ico', '/favicon.svg', '/apple-touch-icon.png']);
  for (const href of icons) expect((await request.get(href)).headers()['content-type'], href).toMatch(/^image\//);
});

test('the home page keeps the tag that proves to Google who owns the site', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('head meta[name="google-site-verification"]')).toHaveAttribute('content', 'dqkeBO5eXf9f7VANfu2CLu-SRpkbxzj92F_EQl4XggY');
});

test('the home page names the site and the software, and claims no rating', async ({ page }) => {
  await page.goto('/');
  const t = await tags(page), [site] = nodes(t, 'WebSite'), [app] = nodes(t, 'SoftwareApplication');
  expect([site.name, site.url]).toEqual(['Open BRX', `${SITE}/`]);
  expect([app.name, app.url, app.offers.price]).toEqual(['Open BRX', `${SITE}/`, '0']);
  expect(app.aggregateRating ?? app.review).toBeUndefined();
});

test('the FAQ markup has every question on the page, word for word', async ({ page }) => {
  await page.goto('/faq/');
  const [faq] = nodes(await tags(page), 'FAQPage');
  const marked = await page.evaluate(list => list.map(q => {
    const el = document.createElement('div');
    el.innerHTML = q.acceptedAnswer.text;
    return { q: q.name, a: el.textContent.replace(/\s+/g, ' ').trim(), links: [...el.querySelectorAll('a')].map(a => a.getAttribute('href')) };
  }), faq.mainEntity);
  // what the page shows: each h3, then everything up to the next heading
  const shown = await page.evaluate(() => [...document.querySelectorAll('main h3')].map(h => {
    let a = '';
    const links = [];
    for (let el = h.nextElementSibling; el && !/^H[1-6]$/.test(el.tagName); el = el.nextElementSibling) {
      a += ' ' + el.textContent;
      links.push(...[...el.querySelectorAll('a')].map(x => x.href.replace(location.origin, '')));
    }
    return { q: h.textContent.trim(), a: a.replace(/\s+/g, ' ').trim(), links };
  }));
  expect(shown.length).toBeGreaterThan(40);
  expect(shown.every(s => s.a), 'a question has no answer').toBe(true);
  expect(marked).toEqual(shown.map(s => ({ ...s, links: s.links.map(l => l.startsWith('/') ? SITE + l : l) })));
  // and the page itself has every question in its source
  const source = fs.readFileSync(path.join(REPO, 'docs/platform/faq.md'), 'utf8');
  expect(marked.length).toBe(source.match(/^### /gm).length);
});

test('the error page stays out of search', async ({ page }) => {
  await page.goto('/no-such-page/');
  const t = await tags(page);
  expect(t.meta.robots).toEqual(['noindex']);
  expect([t.canonical, t.twin, t.ld, t.meta['og:url']]).toEqual([[], [], [], undefined]);
});

test('the sitemap lists every page, dated by its last change', () => {
  const rows = [...read('sitemap.xml').matchAll(/<url><loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?<\/url>/g)];
  expect(rows.map(r => r[1].slice(SITE.length))).toEqual(urls());
  // the same dates from git, one file at a time. A shallow clone cannot know them, and then no page has a date.
  const git = (...args) => execFileSync('git', ['-C', REPO, ...args], { encoding: 'utf8' }).trim();
  const shallow = git('rev-parse', '--is-shallow-repository') !== 'false';
  const day = (...files) => shallow ? undefined : git('log', '-1', '--format=%cs', '--', ...files);
  const twins = manifest().twins;
  for (const [i, file] of Object.values(twins).entries()) {
    const release = ['/index.md', '/platform.md', '/download.md'].includes(Object.keys(twins)[i]) ? ['webapp/download/build.json'] : [];
    expect(rows[i][2], file).toBe(day(`docs/${file}`, ...release));
  }
  expect(read('robots.txt')).toContain(`Sitemap: ${SITE}/sitemap.xml`);
});

test('each Markdown copy names its page as the original', () => {
  const headers = read('_headers');
  for (const u of urls()) {
    const md = u === '/' ? '/index.md' : `${u.slice(0, -1)}.md`;
    expect(headers).toContain(`${md}\n  Link: <${SITE}${u}>; rel="canonical"\n`);
  }
  for (const p of ['/llms-full.txt', '/demo/*']) expect(headers).toContain(`${p}\n  X-Robots-Tag: noindex\n`);
  expect(headers.match(/^\S/gm).length, 'Cloudflare reads 100 rules at most').toBeLessThanOrEqual(100);
});

test('llms.txt lists every page with a description, and its links exist', () => {
  const txt = read('llms.txt');
  for (const md of Object.keys(manifest().twins)) {
    expect(txt.split('\n').find(l => l.includes(`(${SITE}${md}): `)), `llms.txt is missing ${md}`).toMatch(/\): [A-Z].{58,}\.$/);
  }
  for (const [, p] of txt.matchAll(new RegExp(`${SITE}(/[^)\\s]+)`, 'g'))) expect(fs.existsSync(path.join(WEB, p)), p).toBe(true);
});

test('a description is whole sentences from the opening prose', () => {
  expect(describe('## Start\n\n- a list\n\nRead [the guide](/docs/) first. It has `code`.\n')).toBe('Read the guide first. It has code.');
  expect(describe(`Short one. ${'long '.repeat(40)}end.`)).toBe('Short one.');
  expect(describe(`${'long '.repeat(40)}end.`)).toBe('');
});

test('question markup keeps the text of a heading and ends at the next one', () => {
  const [a, b, ...rest] = questions('<h3 id="a">A &amp; <code>b</code>?</h3>\n<p>See <a href="/x/">x</a>, <a href="#y">y</a>, <a href="//e.org/z">z</a>.</p>\n<h2>Next</h2><p>no</p><h3>C?</h3><p>c</p>', 'https://s.org/faq/');
  expect(a).toEqual({ '@type': 'Question', name: 'A & b?', acceptedAnswer: { '@type': 'Answer', text: '<p>See <a href="https://s.org/x/">x</a>, <a href="https://s.org/faq/#y">y</a>, <a href="https://e.org/z">z</a>.</p>' } });
  expect([b.name, b.acceptedAnswer.text, rest]).toEqual(['C?', '<p>c</p>', []]);
});
