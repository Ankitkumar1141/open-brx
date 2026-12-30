// The one list of where everything is. The top bar, the side list of a page and the footer all read it,
// so a page has the same name and the same place on every page. A new page needs a line here: the build refuses one without.
import { esc } from './html.mjs';

export const siteMenu = github => [
  { name: 'The game', links: [
    ['/platform/', 'How it works', 'Laptop, phones and taggers, step by step'],
    ['/launch/', 'The full tour', 'Every feature, with pictures'],
    ['/docs/features/', 'Features', 'What is in it, and how well tested'],
    ['/docs/modes/', 'Game modes', 'Every mode and its rules'],
    ['/arsenal/', 'Arsenal', 'Every weapon and what it is for'],
  ] },
  { name: 'Host a game', links: [
    ['/docs/host/', 'Host a game day', 'Start here: from the box to the first match'],
    ['/docs/install/', 'Install', 'Set up the laptop and the phones'],
    ['/docs/run-a-game/', 'Run a match', 'During the match, and when it goes wrong'],
    ['/docs/stations/', 'Phone stations', 'A spare phone as a hill or a respawn point'],
    ['/docs/leds/', 'The lights', 'What each colour means in play'],
  ] },
  { name: 'BRX manual', links: [
    ['/manual/', 'Overview', 'What is in the manual, with search'],
    ['/manual/hardware/', 'Hardware', 'Every part, and which generation you have'],
    ['/manual/operate/', 'Operate', 'Menus, charging and pairing'],
    ['/manual/gameplay/', 'Gameplay', 'Stock weapons, damage and modes'],
    ['/manual/sound/', 'Sound', 'Voices, volume and updates'],
    ['/manual/sounds/', 'Sound bank', 'Every sound id'],
    ['/manual/fix/', 'Fix', 'Faults, repairs and mods'],
    ['/manual/dev/', 'Developer', 'The Bluetooth protocol'],
  ] },
  { name: 'Help', links: [
    ['/faq/', 'FAQ', 'Quick answers'],
    ['/manual/fix/', 'Fix a tagger', 'The repair page of the manual'],
    ['/docs/', 'All guides', 'Every guide on one page'],
    ['/download/', 'Download', 'The app and Mission Control'],
    [github, 'GitHub', 'Source code and bug reports'],
    ['/privacy/', 'Privacy', 'What the app does with your data'],
    ['/credits/', 'Credits', 'Who this builds on'],
  ] },
];

/** The group a page belongs to: the first one that lists it (Fix is in the manual and in Help). */
export const groupOf = (menu, href) => menu.find(g => g.links.some(([to]) => to === href));

const link = (href, here, inner) => `<a href="${esc(href)}"${here ? ' aria-current="page"' : ''}>${inner}</a>`;

/** The four menus. `<details>` opens without JavaScript; site.js adds Escape and a click outside. */
export function menuBar(menu, href) {
  const mine = groupOf(menu, href);
  return menu.map(g => `<details class="menu${g === mine ? ' here' : ''}" name="menu"><summary>${esc(g.name)}<svg viewBox="0 0 10 6" width="10" height="6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></summary>
<ul>${g.links.map(([to, label, hint]) => `<li>${link(to, g === mine && to === href, `<span>${esc(label)}</span><small>${esc(hint)}</small>`)}</li>`).join('')}</ul></details>`).join('\n');
}

/** The pages beside this one, for a wide screen. */
export function sideList(menu, href) {
  const mine = groupOf(menu, href);
  return mine ? `<nav class="side" aria-label="${esc(mine.name)}"><p>${esc(mine.name)}</p><ul>${mine.links.map(([to, label]) => `<li>${link(to, to === href, esc(label))}</li>`).join('')}</ul></nav>` : '';
}

export const siteMap = menu => `<nav class="sitemap" aria-label="Site map">${menu.map(g => `<div><p>${esc(g.name)}</p><ul>${g.links.map(([to, label]) => `<li>${link(to, false, esc(label))}</li>`).join('')}</ul></div>`).join('')}</nav>`;
