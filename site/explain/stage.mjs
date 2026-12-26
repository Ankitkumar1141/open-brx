// The picture side of the explainer videos. window.load(id, timing) builds one video, window.seek(t) draws
// the frame at t seconds. No wall clock and no CSS animation: the same t always gives the same frame.
import { SCENES } from './scenes.mjs';

const stage = document.querySelector('#stage');
const caption = document.querySelector('#caption');
const clamp = v => Math.min(1, Math.max(0, v));
const ease = p => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
let tracks = [], ticks = [], captions = [];

const START = { x: 960, y: 480, s: 1, o: 0, r: 0 };

function add(html, { cls = '', w, h, style = '', ...start } = {}) {
  const el = document.createElement('div');
  el.className = `el ${cls}`;
  el.style.cssText = `${w ? `width:${w}px;` : ''}${h ? `height:${h}px;` : ''}${style}`;
  el.innerHTML = html;
  stage.append(el);
  const track = { el, start: { ...START, ...start }, keys: [] };
  tracks.push(track);
  const api = {
    el,
    // move to these values, starting at t, over d seconds
    to(t, props, d = 0.6) { track.keys.push({ t, d, props }); return api; },
    show(t, d = 0.35) { return api.to(t, { o: 1 }, d); },
    hide(t, d = 0.35) { return api.to(t, { o: 0 }, d); },
  };
  return api;
}

function draw({ el, start, keys }, t) {
  const v = { ...start };
  for (const k of keys) if (t >= k.t) {
    const p = k.d ? ease(clamp((t - k.t) / k.d)) : 1;
    for (const [n, target] of Object.entries(k.props)) v[n] += (target - v[n]) * p;
  }
  el.style.visibility = v.o < 0.004 ? 'hidden' : 'visible';
  el.style.opacity = v.o;
  el.style.transform = `translate(${v.x}px, ${v.y}px) translate(-50%, -50%) scale(${v.s}) rotate(${v.r}deg)`;
}

window.load = async (id, timing) => {
  stage.replaceChildren();
  tracks = []; ticks = []; captions = timing.captions;
  const at = (line, part = 0) => {
    const l = timing.lines[line];
    if (!l) throw new Error(`No line ${line}`);
    return l.start + part * (l.end - l.start);
  };
  SCENES[id]({ add, at, marks: timing.marks, tick: fn => ticks.push(fn), clamp });
  for (const track of tracks) track.keys.sort((a, b) => a.t - b.t);
  // A CSS background does not hold up fonts.ready, so load each photo by hand too.
  const sources = new Set([...document.images].map(i => i.src));
  for (const e of document.querySelectorAll('.photo')) sources.add(new URL(e.style.backgroundImage.slice(5, -2), location.href).href);
  await Promise.all([...sources].map(async src => {
    const img = new Image();
    img.src = src;
    await img.decode().catch(e => { throw new Error(`${src}: ${e.message}`); });
  }));
  for (const f of ['600 54px Oswald', '600 40px "Chakra Petch"', '500 40px "Chakra Petch"']) {
    if (!(await document.fonts.load(f)).length) throw new Error(`Missing font: ${f}`);
  }
  await document.fonts.ready;
};

window.seek = (t, captioned = true) => {
  for (const track of tracks) draw(track, t);
  for (const fn of ticks) fn(t);
  const c = captioned && captions.find(c => t >= c.start && t < c.end);
  caption.textContent = c ? c.text : '';
  if (caption.scrollWidth > 1920 || caption.offsetHeight > 70) throw new Error(`Caption does not fit: ${c.text}`);
};
