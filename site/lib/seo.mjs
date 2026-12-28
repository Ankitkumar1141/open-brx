// What search engines and AI tools read about a page, and a visitor does not see: the description, the JSON-LD,
// the sitemap dates, the response headers and llms.txt. Everything comes from the page's own source.
import { execFileSync } from 'node:child_process';

export const DESC_MAX = 160;   // about what a search result shows

// Whole sentences from the first prose paragraph, up to DESC_MAX characters, or '' when the first one is
// longer than that. A row in PAGES sets `desc` when that paragraph does not describe the page.
export function describe(body) {
  const para = body.split(/\n\s*\n/).map(x => x.trim()).find(x => x && !/^(#|\||```|!\[|>|[-*+] |\d+\. )/.test(x)) || '';
  const flat = para.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`]/g, '').replace(/\s+/g, ' ').trim();
  let out = '';
  for (const s of flat.match(/.+?[.!?](?=\s|$)/g) || []) {
    if ((out + s).length > DESC_MAX) break;
    out += s;
  }
  return out.trim();
}

// The questions on a page: each h3 and everything up to the next heading, taken from the HTML that the page shows.
// Links become absolute, because a reader of the markup has no page to resolve them against.
export function questions(html, pageUrl) {
  return [...html.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>([\s\S]*?)(?=<h[1-6][ >]|$)/g)].map(([, name, answer]) => ({
    '@type': 'Question',
    name: unescapeHtml(name.replace(/<[^>]+>/g, '')).trim(),
    acceptedAnswer: { '@type': 'Answer', text: answer.trim().replace(/href="([^"]*)"/g, (_, to) => `href="${new URL(to, pageUrl)}"`) },
  }));
}
const unescapeHtml = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

export const breadcrumbs = trail => ({
  '@type': 'BreadcrumbList',
  itemListElement: trail.map(({ name, url }, i) => ({ '@type': 'ListItem', position: i + 1, name, item: url })),
});

// `<` is escaped so that no text in the data can close the script element.
export const jsonLd = nodes => nodes.length
  ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c')}</script>`
  : '';

// The day each source file last changed, from git: { 'docs/platform/faq.md': '2026-12-28' }. A shallow clone gives every
// file the date of its newest commit, so it gives no dates at all: a sitemap with no date is better than a false one.
export function changedDays(repo) {
  const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 });
  const days = {};
  try {
    if (git('rev-parse', '--is-shallow-repository').trim() !== 'false') return days;
    let day;
    for (const line of git('log', '--format=@%cs', '--name-only', '--', 'docs/platform', 'docs/manual', 'webapp/download/build.json').split('\n')) {
      if (line.startsWith('@')) day = line.slice(1);
      else if (line) days[line] ??= day;
    }
  } catch { return {}; }   // not a git checkout
  return days;
}

// Cloudflare reads this file (developers.cloudflare.com/workers/static-assets/headers). A Markdown copy names its HTML
// page as the original, so the two do not compete in search. The rest is for programs, not for search results.
export const headersFile = twins => [
  ...twins.map(({ md, html }) => `${md}\n  Link: <${html}>; rel="canonical"`),
  '/llms-full.txt\n  X-Robots-Tag: noindex',
  '/demo/*\n  X-Robots-Tag: noindex',
].join('\n') + '\n';

export const llmsTxt = ({ site, github, pages }) => `# Open BRX

> Open-source software (MIT) that turns stock Battle Company BRX laser taggers into a hosted game system: Mission Control on a laptop, the Open BRX app on each player's phone, and brx-mcp, a command line and MCP server for the tagger. The site also carries the BRX manual: only confirmed facts are published. Source: ${github}

Every page is also plain Markdown at the same URL with a .md suffix. The whole site in one file: ${site}/llms-full.txt

In the Markdown, a code block marked \`data\` stands for a part that the build generates, such as a weapon list, a video or a download link. Open the HTML page to read that part.

Protocol discovery credit: LaserTagMods (JEDGE / JBOX). Open BRX is independent and not endorsed by Battle Company.

## Pages

${pages.map(p => `- [${p.name}](${site}${p.md}): ${p.desc}`).join('\n')}

## Data

- [Callsign weapons](${site}/data/weapons.json): the values that the Callsign app sends to the tagger for each weapon, as JSON.
- [Sound bank](${site}/data/sounds.json): every known BRX sound id, as JSON.
`;

export const twinOf = slug => slug === '/' ? '/index.md' : `${slug}.md`;
