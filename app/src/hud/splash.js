// The cold-start splash: B, R and X slam in, the slash cuts through, then the wordmark drops into its place on the
// start screen. It is decoration only. It never delays the boot (the app starts underneath it), it never takes a tap
// (pointer-events: none), and the caller plays it only when the start screen is what the phone will show.
// It must never leave a black screen behind: every path out removes the cover.
export const SPLASH_MS = 820;
const WAIT_MS = 400;         // the longest the cover waits for the start screen and its font, before the app shows without it
const CSS = `
#frame.splashing .idle .wm{visibility:hidden}
#splash{position:absolute;inset:0;z-index:9999;overflow:hidden;pointer-events:none}
#splash .bg{position:absolute;inset:0;background:#030407}
#splash .lit{position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse 60% 75% at 50% 50%,rgba(150,205,235,.34),rgba(40,80,110,.12) 55%,transparent 75%)}
#splash .rig{position:absolute;inset:0}
#splash .mark{position:absolute;left:50%;top:50%;white-space:nowrap;font-family:var(--fd);font-style:italic;font-weight:700;font-size:58px;line-height:1.1;letter-spacing:.02em;color:var(--num);transform-origin:50% 50%}
#splash .mark i{display:inline-block;font-style:inherit;white-space:pre;will-change:transform,opacity}
#splash .mark b{display:inline-block;color:var(--glow);will-change:transform,opacity}
[data-env="night"] #splash .mark b{color:var(--num)}
[data-env="night"] #splash .lit{display:none}`;
const SCALE = 2.5;           // the wordmark's size at centre stage, against its size on the start screen
/** The black cover, put up before the start screen can paint. */
function cover(frame) {
  const el = frame.ownerDocument.createElement('div'); el.id = 'splash'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<style>${CSS}</style><div class="bg"></div>`;
  frame.appendChild(el);
  return el;
}
/** Play it in the cover `el`, landing on `target` (the start screen's own wordmark). Resolves when it is over. */
function play(frame, el, target) {
  el.insertAdjacentHTML('beforeend', '<div class="lit"></div><div class="rig"><div class="mark"><i>Open </i><i>B</i><i>R</i><i>X</i><b>/</b></div></div>');
  const $ = s => el.querySelector(s), mark = $('.mark'), [open, B, R, X] = el.querySelectorAll('.mark i'), cut = $('.mark b');
  const run = (n, frames, delay, duration, easing = 'linear') => n.animate(frames, { delay, duration, easing, fill: 'both' });
  // #frame is scaled to the phone, so measure in its own pixels.
  const f = frame.getBoundingClientRect(), k = f.width / frame.offsetWidth || 1, t = target.getBoundingClientRect();
  const dx = (t.left + t.width / 2 - f.left) / k - frame.offsetWidth / 2, dy = (t.top + t.height / 2 - f.top) / k - frame.offsetHeight / 2;
  const at = (x, y, s) => `translate(-50%,-50%) translate(${x}px,${y}px) scale(${s})`;
  // Until OPEN arrives, BRX/ alone sits at the centre.
  const lead = -(open.offsetWidth / 2) * SCALE;
  const slam = (n, x, y, when) => run(n, [
    { transform: `translate(${x}px,${y}px) scale(9)`, opacity: 0, easing: 'cubic-bezier(.55,0,.9,.5)' },
    { transform: `translate(${x * .45}px,${y * .45}px) scale(4.6)`, opacity: .5, offset: .4, easing: 'cubic-bezier(.4,0,.8,.7)' },
    { transform: 'translate(0,0) scale(.93)', opacity: 1, offset: .82, easing: 'ease-out' },
    { transform: 'none', opacity: 1 }], when, 135);
  slam(B, -110, 26, 0); slam(R, 0, -46, 75); slam(X, 110, 26, 150);
  // The slash is a full-height blade that shortens to the glyph.
  run(cut, [{ transform: 'translate(46px,-120px) scale(1.5,9)', opacity: 0, easing: 'cubic-bezier(.6,0,1,.6)' },
    { transform: 'translate(0,0) scale(1.25,6)', opacity: 1, offset: .5, easing: 'cubic-bezier(.1,.9,.2,1)' }, { transform: 'none', opacity: 1 }], 265, 130);
  // OPEN snaps out from behind the B, and the whole mark re-centres with it.
  run(open, [{ transform: 'translateX(46px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 330, 110, 'cubic-bezier(.1,.9,.2,1)');
  run(mark, [{ transform: at(lead, 0, SCALE), offset: 0 }, { transform: at(lead, 0, SCALE), offset: 330 / SPLASH_MS, easing: 'cubic-bezier(.1,.9,.2,1)' },
    { transform: at(0, 0, SCALE), offset: 440 / SPLASH_MS }, { transform: at(0, 0, SCALE), offset: 590 / SPLASH_MS, easing: 'cubic-bezier(.7,0,.15,1)' },
    { transform: at(dx, dy, 1), offset: 1 }], 0, SPLASH_MS);
  // Each landing hits the camera and lights the dark once.
  const hits = [[110, 5], [185, 6], [260, 8], [330, 12]];
  for (const [when, px] of hits) {
    run($('.rig'), [{ transform: 'none' }, { transform: `translate(${px * .5}px,${px}px)` }, { transform: `translate(${-px * .3}px,${-px * .4}px)` }, { transform: 'none' }], when, 70).effect.updateTiming({ fill: 'none' });
    $('.lit').animate([{ opacity: px / 12 }, { opacity: 0 }], { delay: when, duration: 120, easing: 'ease-out' });
  }
  // A class on the frame, not a style on the wordmark: the start screen can render again while this plays.
  frame.classList.add('splashing');
  const out = run($('.bg'), [{ opacity: 1 }, { opacity: 0 }], 610, SPLASH_MS - 610, 'ease-in');
  // The timer covers an animation that never reports its end.
  return new Promise(resolve => { setTimeout(resolve, SPLASH_MS + 500); out.finished.then(resolve, resolve); });
}
/** Play it once on a cold start that opens on the start screen. A phone that is in a match, or asks for less motion, goes
 *  straight to work. */
export async function bootSplash(frame) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const el = cover(frame);
  try {
    // One deadline for both waits. A timer, not only frames: rAF stops while the page is hidden.
    let late = false;
    const deadline = new Promise(/** @param {(v?: unknown) => void} resolve */ resolve => setTimeout(() => { late = true; resolve(); }, WAIT_MS));
    const font = document.fonts.load("italic 700 58px 'Saira Condensed'");
    font.catch(() => {});   // awaited below; this only stops an early rejection reading as unhandled
    while (!late && !frame.querySelector('.idle .wm')) await Promise.race([new Promise(requestAnimationFrame), deadline]);
    await Promise.race([font, deadline]);
    const target = frame.querySelector('.idle .wm');   // asked again: a render may have replaced it
    if (!late && target) await play(frame, el, target);
  } finally { frame.classList.remove('splashing'); el.remove(); }
}
