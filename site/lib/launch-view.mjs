// The generated components of the launch page (docs/platform/launch.md). The facts come from site/lib/launch.mjs.
import fs from 'node:fs';
import { esc, slugify } from './html.mjs';
// The phone's own medal drawings. app/package.json names no module type, so an older Node would not load the file as a
// module by its path. It has no imports, so its text loads as one.
const { medalIcon } = await import(`data:text/javascript,${encodeURIComponent(fs.readFileSync(new URL('../../app/src/hud/medalicons.js', import.meta.url), 'utf8'))}`);


const group = (ctx, id) => {
  const g = ctx.facts.launch.groups.find(x => x.id === id);
  if (!g) throw new Error(`landing: features.mjs has no group "${id}"`);
  return g;
};
const built = ctx => ctx.facts.launch.groups.filter(g => g.id !== 'later');
const words = r => `<strong>${esc(r.name)}</strong><p>${esc(r.text)}</p>`;

/** A lazy `<img>`, with its size so the page does not jump. */
function img(ctx, href, alt) {
  const d = ctx.dims(href);
  return { d, html: `<img src="${esc(ctx.asset(href))}" alt="${esc(alt)}"${d ? ` width="${d.w}" height="${d.h}"` : ''} loading="lazy" decoding="async">` };
}

function picture(ctx, name, alt) {
  const { d, html } = img(ctx, `/launch-img/${name}.jpg`, alt);
  return { html, ratio: d ? d.w / d.h : 1.78, screen: !!d && (d.w / d.h > 2 || d.w > 1300) };
}

/** Column spans of a 6-column grid for n cards: 3 to a row, with the short row first and wider, so no row has a gap. */
const thirds = n => {
  const first = n % 3 === 1 ? (n === 1 ? [6] : [3, 3, 3, 3]) : n % 3 === 2 ? [3, 3] : [];
  return [...first, ...Array(n - first.length).fill(2)];
};
const halves = n => [...(n % 2 ? [6] : []), ...Array(n - (n % 2)).fill(3)];

// A feature with a picture is a card; the rest are open rows below. Every feature keeps one number, page-wide.
// The number is also the point: it is how a reader feels how many there are.
const featureTour = id => ctx => {
  const g = group(ctx, id);
  let n = 0;
  for (const x of built(ctx)) { if (x.id === id) break; n += x.rows.length; }
  const cards = g.rows.filter(r => r.img.length).map(r => ({ r, pics: r.img.map((i, k, all) => picture(ctx, i, `Screenshot: ${r.name}${all.length > 1 ? [', before', ', after'][k] : ''}`)) }));
  const kind = c => c.pics.length > 1 ? 'pair' : c.pics[0].screen ? 'screen' : c.pics[0].ratio < 1.3 ? 'tall' : 'crop';
  const of = k => cards.filter(c => kind(c) === k);
  const spans = { screen: halves, pair: halves, tall: thirds, crop: thirds };
  const mark = () => `<i data-f>${++n}</i>`;
  const card = (c, k, span) => `<li class="s${span} is-${k}${span === 6 && k !== 'screen' && k !== 'pair' ? ' solo' : ''}" data-reveal><div class="pic">${c.pics.map(p => p.html).join('')}</div>${mark()}${words(c.r)}</li>`;
  const shown = ['screen', 'pair', 'tall', 'crop'].flatMap(k => { const list = of(k), s = spans[k](list.length); return list.map((c, i) => card(c, k, s[i])); });
  const rest = g.rows.filter(r => !r.img.length).map(r => `<li data-reveal>${mark()}${words(r)}</li>`);
  return `${shown.length ? `<ul class="tour" aria-label="${esc(g.title)}, with pictures">${shown.join('')}</ul>` : ''}${rest.length ? `<ul class="fgrid" aria-label="${esc(g.title)}">${rest.join('')}</ul>` : ''}`;
};

function contents(ctx) {
  const t = built(ctx).reduce((n, g) => n + g.rows.length, 0);
  return `<p class="total" data-reveal><b data-n="${t}">${t}</b><span>features, and each one is on this page</span></p>
<ul class="ways">${built(ctx).map(g => `<li><a href="#${slugify(g.title)}"><b>${g.rows.length}</b>${esc(g.title)}</a></li>`).join('')}</ul>
<div class="tally" data-tally aria-hidden="true"><b>0</b> of ${t}</div>`;
}

function later(ctx) {
  const rows = group(ctx, 'later').rows;
  const untried = built(ctx).flatMap(g => g.rows).filter(r => r.main && r.state === 'software').map(r => r.name);
  const names = new Intl.ListFormat('en-GB').format(untried);
  return `${untried.length ? `<p class="untried">Built, but not played on a real tagger yet: <b>${esc(names)}</b>. Some of the small details have only run in our automatic tests.</p>` : ''}
<ul class="fgrid" aria-label="Not there yet">${rows.map(r => `<li data-reveal>${words(r)}</li>`).join('')}</ul>`;
}

const secs = ms => `${(ms / 1000).toFixed(1).replace(/\.0$/, '')} s`;
function balanceTable(ctx) {
  const rows = ctx.facts.launch.balance;
  const slow = Math.max(...rows.map(r => r.ttk));
  return `<div class="bal" data-reveal><table><caption>Against a player with 45 health and 70 armour. The fastest is first, and pickups are last.</caption>
<thead><tr><th scope="col">Weapon</th><th scope="col">Hits needed</th><th scope="col">Fastest time</th><th scope="col">Magazine</th><th scope="col">Reload</th></tr></thead>
<tbody>${rows.map(r => `<tr><th scope="row">${esc(r.name)}${r.pickup ? ' <small>pickup</small>' : ''}</th><td>${r.htk}</td><td class="t">${r.ttk ? `<i style="--w:${Math.round(r.ttk / slow * 100)}%"></i>${secs(r.ttk)}` : 'one shot'}</td><td>${r.mag}</td><td>${secs(r.reload)}${r.chain ? ' a shell' : ''}</td></tr>`).join('')}</tbody></table></div>`;
}

const nice = s => s.split(' ').map(w => /^(MVP|K\/D|NON-MVP)$/.test(w) ? w : w[0] + w.slice(1).toLowerCase()).join(' ').replace(/ · NON-MVP$/, '');
function honourWall(ctx) {
  const { medals, awards } = ctx.facts.launch.honours;
  const wall = (title, list) => `<div><p class="wname">${list.length} ${title}</p><ul>${list.map(m => `<li>${medalIcon(m.key, { size: 48, label: '' })}<span>${esc(nice(m.label))}</span></li>`).join('')}</ul></div>`;
  return `<div class="medals" data-reveal>${wall('medals in the match', medals)}${wall('awards at the end', awards)}</div>`;
}

const voiceList = ctx => `<ul class="voices" data-reveal aria-label="The ${ctx.facts.launch.voices.length} voices">${ctx.facts.launch.voices.map(v => `<li>${esc(v)}</li>`).join('')}</ul>`;

function workNumbers(ctx) {
  const w = ctx.facts.launch.work;
  const rows = [
    [w.commits, 'changes to the code and the docs, or a few more'],
    [w.tests, 'automatic tests, run before a change goes in'],
    [w.logWords, 'words in the lab notebook, wrong turns included'],
    [w.hits, 'match hits counted before we trusted the starting weapons'],
    [w.closed, 'bugs, tests and questions closed'],
    [w.days, 'days with a bench test or a field game in the notebook'],
    [w.commands, `tagger commands written down, ${w.proven} of them proven on a real one`],
  ];
  return `<ul class="work">${rows.map(([n, label]) => `<li data-reveal><b data-n="${n}">${n.toLocaleString('en-US')}</b><span>${esc(label)}</span></li>`).join('')}</ul>`;
}

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
function story(ctx) {
  return `<ol class="story">${ctx.facts.launch.milestones.map(m => `<li data-reveal><time datetime="${m.date}">${DAY.format(new Date(m.date))}</time><strong>${esc(m.title)}</strong><p>${esc(m.text)}</p></li>`).join('')}</ol>`;
}

// every weapon that is switched on, as pictures: the arsenal page has the numbers
function weaponWall(ctx) {
  return `<ul class="wwall" aria-label="The weapons">${ctx.facts.arsenal.map(w => `<li data-reveal>${img(ctx, `/photos/weapon-${w.id}.jpg`, `The ${w.name}`).html}<span>${esc(w.name)}</span></li>`).join('')}</ul>`;
}

const IDS = ['modes', 'host', 'kit', 'play', 'weapons', 'handling', 'health', 'down', 'messages', 'stations', 'medals', 'lights', 'signal', 'trouble', 'fix', 'tinker'];
export const launchComponents = {
  ...Object.fromEntries(IDS.map(id => [`features-${id}`, featureTour(id)])),
  'features-later': later, 'launch-contents': contents, 'balance-table': balanceTable, 'medal-wall': honourWall, 'voice-list': voiceList,
  'work-numbers': workNumbers, story, 'weapon-wall': weaponWall,
};
