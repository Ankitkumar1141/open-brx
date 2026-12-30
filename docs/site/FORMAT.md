# The manual source format

This is the whole contract between `docs/manual/*.md` and the site generator (`site/build.mjs`).
If something is not on this page, it is not a feature. Adopted 2026-09-09 (see `../archive/site/SIMPLIFY-PLAN.md`).

## One file, one page

| File | URL | Title |
|---|---|---|
| `docs/platform/platform.md` | `/platform` | The Open BRX platform (marketing landing) |
| `docs/platform/index.md` | `/` | The BRX, unlocked. |
| `docs/platform/arsenal.md` | `/arsenal` | The whole arsenal. Three slots. (marketing landing) |
| `docs/platform/launch.md` | `/launch` | Every feature, large and small, and the work behind it (launch page, see below) |
| `docs/platform/docs.md` | `/docs` | Platform docs |
| `docs/platform/install.md` | `/docs/install` | Install |
| `docs/platform/host.md` | `/docs/host` | Host a game day |
| `docs/platform/run.md` | `/docs/run-a-game` | Running a match |
| `docs/platform/features.md` | `/docs/features` | What's in Open BRX |
| `docs/platform/stations.md` | `/docs/stations` | Use a spare phone as a station |
| `docs/platform/modes.md` | `/docs/modes` | Modes and game setup |
| `docs/platform/leds.md` | `/docs/leds` | What the lights mean in a game |
| `docs/platform/download.md` | `/download` | Download |
| `docs/platform/faq.md` | `/faq` | Questions and answers |
| `docs/platform/privacy.md` | `/privacy` | Privacy policy (for the store listings) |
| `docs/manual/index.md` | `/manual` | Everything known about the Battle Company BRX. One place. |
| `docs/manual/hardware.md` | `/manual/hardware` | Meet the BRX |
| `docs/manual/operate.md` | `/manual/operate` | Operating the BRX |
| `docs/manual/gameplay.md` | `/manual/gameplay` | Gameplay |
| `docs/manual/sound.md` | `/manual/sound` | Sound, voice and updates |
| `docs/manual/sounds.md` | `/manual/sounds` | Sound bank |
| `docs/manual/fix.md` | `/manual/fix` | Fix, mod and accessorise |
| `docs/manual/dev.md` | `/manual/dev` | Developer reference |
| `docs/manual/credits.md` | `/credits` | Credits and sources |

The map lives in `site/build.mjs` and nowhere else. Adding a page means adding a file and a row,
and a line in `site/lib/nav.mjs`: the four menus, the side list and the footer site map all read that list, and the build
refuses a page that is in no menu (`/` needs none: the wordmark goes there).

## The file

```markdown
# Meet the BRX
Last verified: 2026-09-06

One or two plain sentences saying what this page covers.

## A section

Plain CommonMark. Paragraphs, lists, tables, code fences, blockquotes, links.
```

Rules, all of them:

1. **The first line is `# Title`.** It becomes the `<h1>`, and the `<title>` unless the page's row sets `seo` (see
   *What search engines and AI tools read*).
2. **The second line may be `Last verified: YYYY-MM-DD`.** Optional. Rendered as a `<time>` under
   the H1. Nothing else goes in the header.
3. **Everything else is plain CommonMark.** No block markers, no badges, no `src:` lines, no page
   markers, no image manifests, no research backlogs, no audience or goal lines.
4. **No per-page sources section.** A visitor does not care which repo file a fact came from. The
   footer links the repository; the evidence lives in `docs/experiment-log/` and `docs/reference/`.
5. **`##` headings get anchors and appear in the page's table of contents.** `###` and deeper do
   not. So `##` is the unit of navigation: one per thing a reader would link to. A page with two or
   fewer `##` headings gets no table of contents at all.

## Landing pages

Four pages are landings, not doc pages: `docs/platform/index.md` (`/`), `docs/platform/platform.md`
(`/platform`), `docs/platform/arsenal.md` (`/arsenal`) and `docs/manual/index.md` (`/manual`). The generator renders their markdown into distinct shapes:

- `# Title` is the hero headline. The first paragraph is the hero lede. The first list whose items
  are all links is the hero buttons (the first item is the primary button). The first image is the
  hero photo. The `highlight` component can take the place of the photo, as it does on `/`.
- Each `## Short name` opens a section (the short name becomes the anchor; the page does not
  print it). The `### Big headline` directly under it is the section's display headline. The first
  paragraph after that is the section lede.
- A paragraph containing only images renders as a row of screenshots (one image is a wide shot, two
  or three are a row). Image paths are `/shots/<name>.jpg` (generated into `site/shots/` by `site/shots.mjs`,
  which the `site-shots` CI job re-runs whenever the UI source moves past them) or
  `/photos/<name>.jpg|svg` (staged photos in `site/photos/`). The build fails on an image that is not
  in either directory, and publishes every image content-hashed with its width and height.
- A single `/photos/` image that OPENS a section (before its lede) makes that section a full-bleed
  backdrop with the copy over its lower third; a photo placed after the copy is shown whole. In the hero it is the hero photo.
- A list whose items each begin with `**Bold lead.**` renders as a grid of captions.
- A list of links renders as buttons.
- A fenced code block with no language renders as a terminal panel.
- A ` ```data ` fence with one keyword renders a generated component. On landings: `counts`, `modes`,
  `roles`, `arsenal`, `manual`, `release`, `highlight` (the highlight video from `site/media/`, rendered by `site/video/build.mjs`), `explain-platform`, `explain-manual`,
  `explain-mcp` and `explain-weapons` (the narrated explainer videos, rendered by `site/explain/build.mjs`), `huddemo` (the real phone HUD from `app/www`, `?demo&kit`, in the phone frame, loaded on tap; with no JavaScript a line of text replaces the button). On a doc page: `explain-setup` and `explain-host` (the same player), `download` (the Android card off `webapp/download/build.json`),
  plus the two tables below. Every component reads repo source (`site/lib/facts.mjs`), never prose.
- A wide shot followed directly by a caption list sits beside its captions on a desktop, and above them on a phone.
- Only `##` headings get anchors, same as a doc page.

**Landing pages carry capabilities, never status** (the launch page is the exception, below). No `Last verified` line, no dates anywhere, no
"not yet", "unfinished", "coming soon", "so far", no match reports, no version numbers (the build
renders the version from the release sidecar). Facts only, chosen and ordered to sell. A doc page
(`/docs/*`, `/manual/*`) is the opposite: it keeps `Last verified: YYYY-MM-DD` and may cite dates and
current limitations.

### The launch page

`docs/platform/launch.md` (`/launch`) uses the landing shapes, with the layout `launch` in `site/build.mjs`. It is the
one landing that may carry dates, because the build checks them. It lists every feature, large and small, with a
running number:

- **The features** are rows in `site/launch/features.mjs`. Each row has a state (`played`, `bench`, `software` or
  `later`) and its sources. A source is a file, or a file and words that it must still hold (`path#words`). The build
  fails when a source goes, and when a row with `same` disagrees with its row in `docs/platform/features.md`. So a
  bench result changes both files. The page shows no state marks. It names the main features that no real tagger has
  run yet in one line, which the build writes from the states.
- **The pictures** are the optional `img` of a row: a name in `site/launch/img/`, or two names for before and after.
  `node site/launch/shots.mjs [name...]` takes them again from the phone demo and the Mission Control mock. CI does not
  run it, so run it when a screen on the page changes.
- **The numbers** are counted by `site/lib/launch.mjs` from the repo. The one exception is the commit
  count: it is a fixed estimate (`COMMITS`), and nobody has to refresh it.
- **The timeline** is `site/launch/milestones.mjs`, with sources checked the same way.
- **The launch wording** (the version, or "beta") is in the `# Title` line only. A test refuses it anywhere else.

Its components: `launch-contents`, `features-<group>`, `features-later`, `weapon-wall`, `balance-table`, `medal-wall`,
`voice-list`, `work-numbers` and `story` (`site/lib/launch-view.mjs`). `node site/launch/storyboard.mjs site/launch/out` builds the storyboard.

## The one extension: generated data tables

A fenced block with the language `data` and a single keyword on its own line is replaced by a
filterable table rendered in the browser from JSON the build writes:

````markdown
```data
weapons
```
````

Keywords: `weapons` (from `mcp/brx_mcp/mc/weapons.json`) and `sounds` (from
`mcp/brx_mcp/data/sound_catalog.json`). The JSON is the only source. The build never reads facts
out of manual prose.

This is valid CommonMark, so an un-built file degrades to a visible code block rather than to
garbage.

## House style

- **No em dashes.** The build fails on one (`site/build.mjs`). Use a period, a colon, or parentheses.
- **Write for a player.** Short sentences. Say "you". Active voice. State the fact first.
- **No marketing on a doc page.** No superlatives, no positioning against other products, no "we
  built this by". The manual is useful or it is not; it does not argue that it is. The two landing
  pages are the exception, and even there every sentence is a fact.
- **Never simplify a fact away.** Split the sentence instead.
- **`##` headings are the unit of navigation:** one per thing a reader would link to.
- **The developer reference is exact.** In `dev.md`, every command, token, field name, enum and wire
  value stays literal. Simplify the prose around a table, never the table.
- **No provenance marks in the prose.** No per-page sources list and no per-sentence citation. The footer links the repository. Confidence is not published per sentence. The rule that
  only confirmed facts get published is unchanged and lives in `docs/manual/README.md`; the
  evidence lives in `docs/experiment-log/` and `docs/FOLLOWUPS.md`.

## What the build produces

For each file: `<slug>/index.html` and `<slug>.md` (a byte-for-byte copy of the source). Plus
`sitemap.xml`, `robots.txt`, `llms.txt`, `llms-full.txt`, `data/weapons.json`, `data/sounds.json`,
`_redirects`, `_headers`, `404.html`, `.site-manifest.json`, `data/search.json`, and the hashed CSS/JS. Nothing else.

## What search engines and AI tools read

`site/lib/seo.mjs` and `head()` in `site/build.mjs` give every page its tags. None of them changes how a page looks.
`site/test/seo.spec.mjs` checks each page in the sitemap, so a new page fails the suite until its tags are good.

- **Title and description.** The title is `# Title | Open BRX`. The description is the first whole sentences of the
  opening paragraph, up to 160 characters. When those say too little in a list of search results, set `seo` (at most 60
  characters) and `desc` (60 to 160) on the page's row in `PAGES`. Keep them as true as the page.
- **Share card.** Every page uses `site/photos/og.jpg`.
- **Structured data (JSON-LD).** The home page has `WebSite` and `SoftwareApplication`. Every other page has a
  `BreadcrumbList`. A row with `faq: true` also gets a `FAQPage`: each `###` is a question, and the text up to the next
  heading is its answer. The build takes both from the page's own HTML, so never write an answer twice. Google stopped
  showing FAQ results on 7 May 2026, so this markup is for other readers.
- **Icons.** `webapp/favicon.svg` is the source: the blue slash on a dark tile. `site/public/favicon.ico` (16, 32 and 48
  pixels) and `site/public/apple-touch-icon.png` (180 pixels, square corners) are renders of it: change all three together.
- **Google tag.** The home page carries the `google-site-verification` tag for Search Console. Do not remove it: Google
  checks it again later.
- **Left out on purpose.** Ratings, because none exist. `Article`, because these pages are not news or blog posts.
  `VideoObject`, because Google shows a video result only for a page that is mainly about one video.
- **Sitemap dates.** `lastmod` is the day of the last commit to the page's source, not `Last verified`, or of the last app
  release on a page that shows its version. A shallow clone
  cannot know that day, so a build in one writes no `lastmod`. Cloudflare clones shallow, so
  `build:ci` fetches the rest of the history first.
- **Markdown copies.** `_headers` names the HTML page as the canonical one for each `.md` copy, and keeps
  `llms-full.txt` and the HUD demo out of search. The 404 page has `noindex`, because Cloudflare serves `/404` with a
  200 status.

## Old URLs

The site published 74 URLs before 2026-09-09. The ones that went away are absorbed by explicit rules (not splats: a splat also matches the live page and loops it) in
`site/public/_redirects`, copied into the build verbatim and parsed natively by Cloudflare. That
file is frozen history: the old URL set cannot grow, so it never needs editing. `site/test/old-urls.txt`
is the frozen list, and a test step fails if any entry would 404 or if a rule points at a page that
does not exist.
