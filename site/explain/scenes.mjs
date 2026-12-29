// What each explainer shows, in time with the narration. at('p4', 0.5) is the middle of spoken line p4.
// The canvas is 1920 by 1080. Keep the picture above y = 900: the captions sit below it.
const shot = name => `<img src="/explain/screens/${name}.jpg" alt="">`;
const photo = (add, name, o) => add('', { cls: 'photo', w: 1920, h: 1080, y: 540, ...o, style: `background-image:url("/photos/${name}.jpg");${o.style || ''}` });
// a laptop showing one screen; zoom > 1 shows its top left part larger, and a negative zoom its top right part
const laptop = (add, name, zoom, o) => add(`<div><img src="/explain/screens/${name}.jpg" alt="" style="width:${Math.abs(zoom) * 100}%;${zoom < 0 ? `margin-left:${(1 + zoom) * 100}%` : ''}"></div>`, { cls: 'laptop', w: 1220, ...o });
const spot = (add, x, y, w, h, a, b) => add('', { w, h, x, y, style: 'border:5px solid #ffb02e;border-radius:14px' }).show(a, 0.2).hide(b, 0.2);
// a box around a part of a screen that is drawn at (cx, cy), w by h
const mark = (add, m, cx, cy, w, h, a, b) => spot(add, cx - w / 2 + (m.x + m.w / 2) * w, cy - h / 2 + (m.y + m.h / 2) * h, m.w * w + 20, m.h * h + 20, a, b);
const TICK = '<svg viewBox="0 0 44 44"><path d="M8 23l10 10 18-22"/></svg>';

// a box around a part of the screen in a laptop at (960, 460), with the laptop's own zoom
const onLaptop = (add, m, zoom, a, b) => {
  const w = 1196 * Math.abs(zoom), h = w * 0.625;
  mark(add, m, zoom < 0 ? 1558 - w / 2 : 362 + w / 2, 96 + h / 2, w, h, a, b);
};
// one step of a list: its number, then its words
const step = (add, n, text, y) => add(`<span class="acc" style="display:inline-block;width:110px">${n}</span>${text}`, { cls: 'txt', y, style: 'font-size:92px;width:900px' });

function big(add, at, line, first, second, split, out) {
  add(first, { cls: 'big', y: 390 }).show(at(line), 0.15).hide(out, 0.2);
  add(second, { cls: 'big', y: 600 }).show(at(line, split), 0.12).hide(out, 0.2);
}

function endCard(add, t, title, sub, url) {
  photo(add, 'hero', { style: 'background-position:20% 40%' }).to(t - 0.1, { o: 0.2 }, 0.6);
  add(title, { cls: 'big', y: 370, style: 'font-size:150px' }).show(t, 0.5);
  add(sub, { cls: 'ui muted', y: 525, style: 'font-size:48px' }).show(t + 0.25, 0.5);
  add(url, { cls: 'ui acc', y: 660, style: 'font-size:56px' }).show(t + 0.5, 0.5);
}

export const SCENES = {
  platform({ add, at, tick, clamp }) {
    // 1. the gun, and nobody keeping score
    const kit = photo(add, 'kit', { style: 'background-position:50% 45%', o: 1, s: 1.12 });
    kit.to(0, { s: 1.02 }, at('p2')).to(at('p2', 0.28), { o: 0.22 }, 0.6).hide(at('p3') - 0.2, 0.4);
    const score = add('<span style="color:#5b9bff">Blue ?</span><span class="muted" style="margin:0 60px">:</span><span style="color:#ffd23f">Yellow ?</span>', { cls: 'big', y: 440, style: 'font-size:150px' });
    score.show(at('p2', 0.36), 0.3).hide(at('p3') - 0.2);

    // 2. the phone on the gun, then what the phone shows
    const hero = photo(add, 'hero', { style: 'background-position:20% 40%', s: 1.02 });
    hero.show(at('p3') - 0.1, 0.5).to(at('p3', 0.3), { s: 1.35, x: 1240, y: 640 }, 2.2).hide(at('p4') - 0.15, 0.4);
    const hud = add(shot('hud-live') + shot('hud-live-hit') + shot('hud-down'), { cls: 'phone', w: 1500, y: 450, s: 0.8 });
    hud.show(at('p4') - 0.2, 0.4).to(at('p4') - 0.2, { s: 1 }, 0.7).to(at('p5') - 0.35, { x: 235, y: 700, s: 0.23 }, 0.7);
    const [, hit, down] = hud.el.querySelectorAll('img');
    tick(t => { hit.style.opacity = +(t > at('p4', 0.5)); down.style.opacity = +(t > at('p4', 0.68) && t < at('p5') - 0.3); });
    hud.hide(at('p5', 0.62), 0.3);
    // point at health and ammo as they are named
    spot(add, 540, 640, 640, 250, at('p4', 0.2), at('p4', 0.33));
    spot(add, 1395, 610, 530, 310, at('p4', 0.35), at('p4', 0.47));

    // 3. the laptop: pick, teams, start
    const lap = laptop(add, 'mc-play', 1.5, { x: 1110, y: 460 });
    lap.show(at('p5') - 0.2, 0.4).hide(at('p5', 0.6), 0.3);
    const lap2 = laptop(add, 'mc-kit', 1.45, { x: 1110, y: 460 });
    lap2.show(at('p5', 0.42), 0.25).hide(at('p5', 0.68), 0.3);
    // 4. one start on every phone, then they spread out from the laptop
    const HOME = { x: 960, y: 460 };
    const players = [[330, 250, 'b'], [1610, 260, 'y'], [1690, 600, 'b'], [250, 610, 'y'], [620, 760, 'b'], [1330, 750, 'y']];
    const svg = add('<svg id="lines" viewBox="0 0 1920 1080"></svg>', { w: 1920, h: 1080, y: 540, o: 1 }).el.querySelector('svg');
    const ring = add('', { cls: 'ring', w: 780, h: 680, ...HOME, s: 0.4 });
    ring.show(at('p6') - 0.1).to(at('p6') - 0.1, { s: 1 }, 0.8).hide(at('p7') - 0.3);
    add('Wi-Fi', { cls: 'ui', x: 960, y: 118, style: 'font-size:34px;color:#8fd3ff;background:var(--bg);padding:0 16px' }).show(at('p6') + 0.3).hide(at('p7') - 0.3);
    const small = laptop(add, 'mc-play', 1.5, { ...HOME, s: 0.25 });
    small.show(at('p6') - 0.1, 0.4).to(at('p6', 0.75), { o: 0.45 }, 0.6).hide(at('p7') - 0.3);
    small.to(at('p8') - 0.2, { o: 1 }, 0.4).hide(at('p8', 0.62), 0.3);
    const phones = players.map(([x, y, team], i) => {
      const gx = 510 + (i % 3) * 450, gy = i < 3 ? 330 : 610;                      // the grid at the countdown
      const far = Math.hypot(x - 960, y - 460);
      const near = { x: 960 + (x - 960) / far * 300, y: 460 + (y - 460) / far * 250 };       // around the laptop
      const ph = add(shot('hud-armed') + shot('hud-live'), { cls: `phone mini ${team}`, w: 400, x: gx, y: gy });
      const [, live] = ph.el.querySelectorAll('img');
      live.style.opacity = 0;
      tick(t => { live.style.opacity = +(t > at('p6') - 0.45); });
      ph.show(at('p5', 0.66), 0.25)
        .to(at('p6') - 0.3, { ...near, s: 0.44 }, 0.7)
        .to(at('p6', 0.5) + i * 0.08, { x, y, s: 0.62 }, 1.5)
        .hide(at('p7') - 0.3)
        .to(at('p8') - 0.2, { o: 1 }, 0.4)
        .to(at('p8') + 0.1 + i * 0.06, { ...near, s: 0.44 }, 1.3)
        .hide(at('p8', 0.62), 0.3);
      return ph.el;
    });
    // a link line shows while a phone is inside the ring; it breaks outside
    tick(t => {
      const on = (t > at('p6') - 0.1 && t < at('p7') - 0.2) || (t > at('p8') && t < at('p8', 0.62));
      svg.innerHTML = !on ? '' : phones.map(el => {
        const m = new DOMMatrix(getComputedStyle(el).transform);
        const cx = m.e + el.offsetWidth / 2, cy = m.f + el.offsetHeight / 2;
        const d = Math.hypot(cx - 960, cy - 460), o = clamp((420 - d) / 60) * +el.style.opacity;
        return `<line x1="960" y1="460" x2="${cx}" y2="${cy}" stroke="#39b4ff" stroke-width="5" opacity="${o}"/>`;
      }).join('');
    });
    big(add, at, 'p7', 'Lose the Wi-Fi?', 'Keep playing.', 0.56, at('p8') - 0.3);
    const recap = laptop(add, 'mc-recap', 1.2, { y: 460, s: 0.9 });
    recap.show(at('p8', 0.6), 0.3).to(at('p8', 0.6), { s: 1 }, 0.6).hide(at('p9') - 0.2);
    endCard(add, at('p9'), 'Open BRX', 'Free and open source. The gun keeps its own software.', 'github.com/tony99nyr/open-brx');
  },

  manual({ add, at, marks, tick, clamp }) {
    const kit = photo(add, 'kit', { style: 'background-position:50% 45%', o: 1, s: 1.12 });
    kit.to(0, { s: 1.02 }, at('m2') - 0.4)
      .to(at('m2') - 0.2, { s: 2.3, x: 946, y: 9 }, 1.4)
      .to(at('m2', 0.62), { o: 0.18 }, 0.5).hide(at('m3') - 0.2);
    spot(add, 1400, 175, 480, 330, at('m1', 0.6), at('m2') - 0.3);
    const click = add('click.', { cls: 'txt', x: 600, y: 650, style: 'font-size:120px;color:#ffb02e' });
    click.show(at('m2', 0.34), 0.05).hide(at('m2', 0.62), 0.2);
    add('So where do you look?', { cls: 'big', y: 440, style: 'font-size:130px' }).show(at('m2', 0.66), 0.2).hide(at('m3') - 0.2);

    // scattered answers fly into one manual
    const bits = [
      ['A PDF', 'Page 14, maybe', 420, 250, -5, 'paper', 0.54], ['A video', 'Somewhere near the end', 1440, 270, 4, '', 0.68],
      ["Somebody's old post", '"Mine did that too"', 900, 520, -2, '', 0.84], ['Another PDF', 'For the older model', 1500, 640, -4, 'paper', 0.03],
      ['A group chat', 'Scroll up a bit', 380, 690, 5, '', 0.18],
    ];
    for (const [title, sub, x, y, r, cls, part] of bits) {
      add(`${title}<small>${sub}</small>`, { cls: `card ${cls}`, w: 520, x, y, r, s: 0.94 })
        .show(at('m3', part), 0.18).to(at('m3', part), { s: 1 }, 0.3)
        .to(at('m4') - 0.1, { x: 960, y: 460, r: 0, s: 0.3 }, 0.7).hide(at('m4') + 0.4, 0.25);
    }
    const home = add(shot('manual-home'), { cls: 'screen', w: 1290, y: 460, s: 0.6 });
    home.show(at('m4') + 0.3, 0.3).to(at('m4') + 0.3, { s: 1 }, 0.7).hide(at('m4', 0.52), 0.2);
    add(shot('manual-doors'), { cls: 'screen', w: 1290, y: 460 }).show(at('m4', 0.42), 0.25).hide(at('m5') - 0.2);
    marks.doors.forEach((m, i) => mark(add, m, 960, 460, 1290, 806, at('m4', [0.46, 0.65, 0.82][i]), at('m4', [0.63, 0.8, 1][i])));

    // the rule: three facts, each with how it was confirmed
    const facts = [
      ['Tested on a real gun', 0.42, 250], ['In an official BRX manual', 0.62, 430], ['Owners already agree on it', 0.85, 610],
    ];
    for (const [text, part, y] of facts) {
      add(text, { cls: 'card', w: 860, x: 1010, y, style: 'font-size:46px' }).show(at('m5', part), 0.2).hide(at('m6') - 0.2);
      add(TICK, { cls: 'mark yes', x: 505, y, s: 0.5 }).show(at('m5', part) + 0.15, 0.1).to(at('m5', part) + 0.15, { s: 1.25 }, 0.25).hide(at('m6') - 0.2);
    }
    add('One rule: it has to be confirmed', { cls: 'txt', y: 430, style: 'font-size:92px' }).show(at('m5', 0.08), 0.25).hide(at('m5', 0.38), 0.25);
    big(add, at, 'm6', "If we're not sure,", 'we leave it out.', 0.56, at('m7') - 0.25);

    // back to the gun that would not fire
    const box = add('<span></span>', { cls: 'search', w: 1000, h: 110, y: 430 });
    const typed = box.el.firstChild, words = "won't fire";
    tick(t => { typed.textContent = words.slice(0, Math.round(clamp((t - at('m7', 0.18)) / (at('m7', 0.42) - at('m7', 0.18))) * words.length)) + (t < at('m7', 0.46) ? '|' : ''); });
    box.show(at('m7') - 0.1).hide(at('m7', 0.47), 0.2);
    const fix = add(shot('manual-fix'), { cls: 'screen', w: 1060, y: 460 });
    fix.show(at('m7', 0.47), 0.25).hide(at('m8') - 0.2);
    marks.steps.forEach((m, i) => {
      const t = at('m7', 0.56 + i * 0.11), y = 460 - 407 + m.y * 813 + 16;
      add(TICK, { cls: 'mark yes', x: 365, y, s: 0.6 }).show(t, 0.1).to(t, { s: 1 }, 0.25).hide(at('m8') - 0.2);
    });
    endCard(add, at('m8'), 'The BRX manual', 'Free to read. Open to corrections.', 'Part of Open BRX');
  },

  mcp({ add, at }) {
    const kit = photo(add, 'kit', { style: 'background-position:50% 45%', o: 1, s: 1.12 });
    kit.to(0, { s: 1.02 }, at('c2') - 0.4).to(at('c2') - 0.2, { o: 0.14 }, 0.5).hide(at('c3') - 0.2);

    // the gun's own words, as they come off the Bluetooth link
    const wire = ['$BUT,0,1,*', '$ALCD,31,100,0,384,0,*', '$HIR,4,0,19,2,9,0,3,*', '$HP,43,0,0,*', '$BUT,0,0,*'];
    wire.forEach((w, i) => add(w, { cls: 'wire', y: 220 + i * 110, style: 'font-size:64px' }).show(at('c2', 0.22) + i * 0.16, 0.05).hide(at('c3') - 0.2));

    // assistant <-> tool <-> gun
    const node = (title, sub, x) => add(`${title}<small>${sub}</small>`, { cls: 'card', w: 470, x, y: 380, style: 'text-align:center;font-size:46px' });
    node('AI assistant', 'speaks your language', 340).show(at('c3') - 0.05).hide(at('c4') - 0.2);
    node('Laser tag gun', 'speaks Bluetooth', 1580).show(at('c3', 0.2)).hide(at('c4') - 0.2);
    node('Our tool', 'speaks both', 960).show(at('c3', 0.62), 0.2).hide(at('c4') - 0.2).el.style.borderColor = '#39b4ff';
    for (const x of [650, 1270]) add('', { w: 130, h: 6, x, y: 380, style: 'background:#39b4ff' }).show(at('c3', 0.72), 0.2).hide(at('c4') - 0.2);
    // what the tool does to one message
    add('$BUT,0,1,*', { cls: 'wire', x: 1580, y: 580, style: 'font-size:46px' }).show(at('c3', 0.3)).hide(at('c4') - 0.2);
    add('"The trigger was pulled."', { cls: 'ui', x: 340, y: 580 }).show(at('c3', 0.84), 0.2).hide(at('c4') - 0.2);

    // two conversations
    const say = (html, who, y, t, out, w) => add(html, { cls: `bubble ${who}`, w, x: who === 'me' ? 1560 - w / 2 : 360 + w / 2, y }).show(t, 0.2).to(out, { o: 0 }, 0.25);
    const note = add('Example chat', { cls: 'ui muted', x: 480, y: 90, style: 'font-size:30px' });
    note.show(at('c4') - 0.1).hide(at('c7') - 0.2);
    const o1 = at('c5') - 0.25;
    say('Which of my guns needs charging?', 'me', 210, at('c4', 0.22), o1, 740);
    say('<span class="muted">Found 3 guns. Checking batteries…</span>', 'ai', 360, at('c4', 0.58), o1, 760);
    [['Gun 1', '8.1 V', 0.9, '#3ddc84'], ['Gun 2', '7.9 V', 0.8, '#3ddc84'], ['Gun 3', '6.8 V', 0.16, '#ff5a4f']].forEach(([n, v, f, c], i) => {
      const t = at('c4', 0.68) + i * 0.22, y = 490 + i * 84;
      add(`<div style="display:flex;align-items:center;gap:34px"><span style="width:130px">${n}</span><span style="width:430px;height:30px;border:2px solid #2c3d50;border-radius:6px;padding:4px;box-sizing:content-box"><i style="display:block;height:100%;width:${f * 100}%;background:${c};border-radius:3px"></i></span><span class="muted">${v}</span></div>`, { cls: 'ui', x: 780, y }).show(t, 0.15).to(o1, { o: 0 }, 0.25);
    });
    say('Charge gun 3. The other two are fine.', 'ai', 800, at('c4', 0.93), o1, 820);
    const o2 = at('c6') - 0.25;
    say("I'm going to pull the trigger. Tell me what you see.", 'me', 230, at('c5', 0.12), o2, 1060);
    say('<span class="muted">Waiting for the trigger…</span>', 'ai', 400, at('c5', 0.54), o2, 560);
    say('Got it. One shot fired, and you have 31 rounds left.', 'ai', 570, at('c5', 0.8), o2, 1130);

    // blocked
    const o3 = at('c7') - 0.2;
    say('Factory reset gun 3, please.', 'me', 330, at('c6') - 0.05, o3, 660);
    say('No. That command is blocked.', 'ai', 510, at('c6', 0.78), o3, 660);
    big(add, at, 'c7', 'Even if you', 'say please.', 0.5, at('c8') - 0.25);

    photo(add, 'hero', { style: 'background-position:20% 40%' }).to(at('c8') - 0.1, { o: 0.2 }, 0.6);
    add('brx-mcp', { cls: 'big', y: 360 }).show(at('c8') - 0.05, 0.3);
    add('A new tool for your AI assistant', { cls: 'ui muted', y: 520, style: 'font-size:52px' }).show(at('c8', 0.3), 0.3);
    add('github.com/tony99nyr/open-brx', { cls: 'ui acc', y: 660, style: 'font-size:56px' }).show(at('c9'), 0.4);
  },

  host({ add, at, marks, tick }) {
    const hero = photo(add, 'hero', { style: 'background-position:20% 40%', o: 1, s: 1.08 });
    hero.to(0, { s: 1.02 }, at('h2') - 0.3).to(at('h1', 0.5), { o: 0.14 }, 0.5).hide(at('h2') - 0.2);
    ['Get connected', 'Pick a game', 'Start'].forEach((text, i) => step(add, i + 1, text, 270 + i * 170).show(at('h1', 0.62) + i * 0.3, 0.2).hide(at('h2') - 0.2));

    // 1. the gun, the headset, the phone, then the Wi-Fi around the laptop
    const kit = photo(add, 'kit', { style: 'background-position:50% 45%', s: 1.02 });
    kit.show(at('h2') - 0.1, 0.4).hide(at('h2', 0.72), 0.3);
    spot(add, 760, 520, 1330, 560, at('h2', 0.4), at('h2', 0.5));
    spot(add, 1400, 175, 480, 330, at('h2', 0.5), at('h2', 0.6));
    add(shot('hud-kitted'), { cls: 'phone', w: 760, x: 1420, y: 640, s: 0.9 }).show(at('h2', 0.6), 0.2).to(at('h2', 0.6), { s: 1 }, 0.3).hide(at('h2', 0.72), 0.2);
    const ring = add('', { cls: 'ring', w: 1240, h: 700, y: 460, s: 0.7 });
    ring.show(at('h2', 0.74)).to(at('h2', 0.74), { s: 1 }, 0.6).hide(at('h3') - 0.2);
    add('Wi-Fi', { cls: 'ui', y: 110, style: 'font-size:34px;color:#8fd3ff;background:var(--bg);padding:0 16px' }).show(at('h2', 0.8)).hide(at('h3') - 0.2);
    laptop(add, 'mc-play', 1.5, { y: 460, s: 0.3 }).show(at('h2', 0.74)).hide(at('h3') - 0.2);
    [[600, 330], [600, 590], [1320, 330], [1320, 590]].forEach(([x, y], i) => add(shot('hud-kitted'), { cls: 'phone mini b', w: 270, x, y }).show(at('h2', 0.76) + i * 0.1, 0.2).hide(at('h3') - 0.2));

    // the phone scans the code, the player taps a gun, and the laptop puts a name to it
    add(shot('mc-code'), { cls: 'screen', w: 470, x: 560, y: 450 }).show(at('h3') - 0.1, 0.25).hide(at('h3', 0.27), 0.2);
    add(shot('hud-scan'), { cls: 'phone', w: 800, x: 1320, y: 450 }).show(at('h3', 0.03), 0.25).hide(at('h3', 0.27), 0.2);
    add(shot('hud-idle'), { cls: 'phone', w: 1500, y: 450 }).show(at('h3', 0.28), 0.25).hide(at('h3', 0.54), 0.2);
    mark(add, marks.gun, 960, 450, 1472, 1472 * 411 / 891, at('h3', 0.36), at('h3', 0.54));
    laptop(add, 'mc-kit', 1.45, { y: 460 }).show(at('h3', 0.55), 0.25).hide(at('h4') - 0.2);

    // 2. the game
    laptop(add, 'mc-play', 1.45, { y: 460 }).show(at('h4') - 0.1).hide(at('h4', 0.88), 0.2);
    laptop(add, 'mc-play', 1, { y: 460 }).show(at('h4', 0.86), 0.2).hide(at('h5') - 0.2);
    marks.play.forEach((m, i) => onLaptop(add, m, i === 2 ? 1 : 1.45, at('h4', [0.3, 0.64, 0.92][i]), i === 2 ? at('h5') - 0.2 : at('h4', [0.6, 0.86][i])));

    // ready, and who is not
    const ready = add(shot('hud-kitted') + shot('hud-kitted-ready'), { cls: 'phone', w: 1500, y: 450 });
    ready.show(at('h5') - 0.1).hide(at('h5', 0.47), 0.25);
    const tapped = ready.el.querySelectorAll('img')[1];
    tick(t => { tapped.style.opacity = +(t > at('h5', 0.36)); });
    laptop(add, 'mc-lobby', -1.25, { y: 460 }).show(at('h5', 0.47), 0.25).hide(at('h6') - 0.2);
    marks.notReady.forEach(m => onLaptop(add, m, -1.25, at('h5', 0.72), at('h6') - 0.2));

    // 3. every phone is ready, then the countdown
    [[510, 330], [960, 330], [1410, 330], [510, 610], [960, 610], [1410, 610]].forEach(([x, y], i) => {
      add(shot('hud-kitted-ready'), { cls: 'phone mini b', w: 400, x, y }).show(at('h6') + i * 0.08, 0.2).to(at('h6', 0.55), { o: 0.16 }, 0.4).hide(at('h7') - 0.25);
    });
    const count = add('30', { cls: 'big', y: 450, style: 'font-size:420px' });
    count.show(at('h6', 0.58), 0.2).hide(at('h7') - 0.25);
    tick(t => { count.el.textContent = String(30 - Math.max(0, Math.floor(t - at('h6', 0.7)))); });
    big(add, at, 'h7', 'Now leave the laptop.', 'Go and play.', 0.58, at('h8') - 0.25);

    laptop(add, 'mc-recap', 1.2, { y: 460, s: 0.9 }).show(at('h8') - 0.1).to(at('h8') - 0.1, { s: 1 }, 0.6).hide(at('h9') - 0.2);
    photo(add, 'kit', { style: 'background-position:50% 45%', s: 1.02 }).show(at('h9') - 0.1, 0.4).hide(at('h10') - 0.1);
    spot(add, 1400, 175, 480, 330, at('h9', 0.4), at('h10') - 0.2);
    endCard(add, at('h10'), 'Host a match', 'The full guide is on this page.', 'Part of Open BRX');
  },

  setup({ add, at, marks, tick, clamp }) {
    const CODE = 'GUN-A';                       // made up: never a real headset code
    const tag = (x, y, size = 44) => add(CODE, { cls: 'ui', x, y, s: 1.5, style: `font-size:${size}px;color:#1a2430;background:#ffb02e;padding:6px 20px;border-radius:8px;box-shadow:0 8px 24px #000a` });
    const hero = photo(add, 'hero', { style: 'background-position:20% 40%', o: 1, s: 1.08 });
    hero.to(0, { s: 1.02 }, at('s2') - 0.3).to(at('s1', 0.55), { o: 0.14 }, 0.5).hide(at('s2') - 0.2);
    add('Set up a game day', { cls: 'big', y: 430, style: 'font-size:150px' }).show(at('s1', 0.6), 0.25).hide(at('s2') - 0.2);

    // the same tagger three times, with the name that each one has out of the box
    [430, 960, 1490].forEach((x, i) => {
      add('', { cls: 'photo screen', w: 480, h: 330, x, y: 350, style: 'background-image:url("/photos/kit.jpg");background-size:560px auto;background-position:50% 52%' }).show(at('s2', 0.05) + i * 0.15, 0.2).hide(at('s3') - 0.2);
      add('Tactix2', { cls: 'card', w: 480, x, y: 640, style: 'text-align:center;font-size:52px' }).show(at('s2', 0.56) + i * 0.15, 0.2).hide(at('s3') - 0.2);
    });

    // the code goes from the headset to the tagger
    const kit = photo(add, 'kit', { style: 'background-position:50% 45%', s: 1.02 });
    kit.show(at('s3') - 0.1, 0.4).hide(at('s4') - 0.15, 0.3);
    spot(add, 1400, 175, 480, 330, at('s3', 0.08), at('s3', 0.42));
    tag(1400, 385).show(at('s3', 0.22), 0.1).to(at('s3', 0.22), { s: 1 }, 0.25).hide(at('s4') - 0.15);
    const label = tag(1400, 385);
    label.to(0, { s: 1 }, 0).show(at('s3', 0.44), 0.1).to(at('s3', 0.46), { x: 1090, y: 560 }, 0.9)
      .to(at('s3', 0.84), { s: 1.35 }, 0.2).to(at('s3', 0.84) + 0.25, { s: 1 }, 0.25).hide(at('s4') - 0.15);

    // four places, one code
    const crop = 'background-image:url(&quot;/photos/kit.jpg&quot;);';
    const places = [
      ['Headset', 0.36, `<div class="photo" style="height:250px;${crop}background-size:1240px auto;background-position:-690px -100px;filter:brightness(1.7)"></div>`],
      ['Tagger', 0.48, `<div class="photo" style="height:250px;${crop}background-size:760px auto;background-position:-250px -170px"></div>`],
      ['Phone', 0.57, `<div style="height:250px;overflow:hidden;position:relative">${shot('hud-idle')}</div>`],
      ['Laptop', 0.68, `<div style="height:250px;overflow:hidden">${shot('mc-gun')}</div>`],
    ];
    places.forEach(([name, part, picture], i) => {
      const x = 285 + i * 450, o = at('s5') - 0.3;
      const el = add(picture, { cls: 'screen', w: 420, x, y: 330 }).show(at('s4', part), 0.2).hide(o).el;
      if (name === 'Phone') {                   // the row of the list with the code, large
        const m = marks.gun, w = 416 * 2.6;
        el.querySelector('img').style.cssText = `position:absolute;width:${w}px;left:${20 - m.x * w}px;top:${125 - (m.y + m.h / 2) * w * 411 / 891}px`;
      }
      add(name, { cls: 'ui', x, y: 520, style: 'font-size:48px' }).show(at('s4', part), 0.2).hide(o);
      tag(x, 640, 54).show(at('s4', part) + 0.15, 0.1).to(at('s4', part) + 0.15, { s: 1 }, 0.25).hide(o);
    });
    add('Once, at home', { cls: 'big', y: 430, style: 'font-size:150px' }).show(at('s4') - 0.05, 0.2).hide(at('s4', 0.3), 0.2);
    big(add, at, 's5', 'Grab any gun.', 'Find its headset.', 0.5, at('s6') - 0.25);

    // the field: the router in the middle, then the laptop and the phones
    const svg = add('<svg viewBox="0 0 1920 1080" width="1920" height="1080"></svg>', { w: 1920, h: 1080, y: 540, o: 1 }).el.querySelector('svg');
    const HUB = { x: 960, y: 330 }, out = at('s10', 0.56);
    const ring = add('', { cls: 'ring', w: 1240, h: 720, y: 460, s: 0.3 });
    ring.show(at('s6', 0.75)).to(at('s6', 0.75), { s: 1 }, 0.8).hide(out);
    add('Wi-Fi', { cls: 'ui', y: 100, style: 'font-size:34px;color:#8fd3ff;background:var(--bg);padding:0 16px' }).show(at('s6', 0.82)).hide(out);
    const router = add(`<svg viewBox="0 0 200 300" width="200" height="300" fill="none" stroke="#8fd3ff" stroke-width="7" stroke-linecap="round">
      <path d="M100 150v140M60 292h80" stroke="#48607a"/><path d="M58 104V46M142 104V46"/><rect x="34" y="104" width="132" height="46" rx="9" fill="#131c27"/><path d="M62 127h4M86 127h4" stroke="#3ddc84" stroke-width="10"/></svg>`, { w: 200, x: 960, y: 420, s: 2 });
    router.show(at('s6', 0.2), 0.25).to(at('s6', 0.66), { y: 390, s: 1 }, 0.7).hide(out);
    add('No internet needed', { cls: 'txt', x: 960, y: 800, style: 'font-size:64px' }).show(at('s6', 0.42), 0.2).hide(at('s6', 0.66), 0.2);
    const lap = laptop(add, 'mc-play', 1.5, { x: 960, y: 700, s: 0.24 });
    lap.show(at('s7', 0.04)).hide(out);
    const spots = [[540, 300, 180, 250], [540, 620, 200, 700], [1380, 300, 1740, 250], [1380, 620, 1720, 700]];
    const phones = spots.map(([x, y, fx, fy], i) => {
      const ph = add(shot('hud-kitted') + shot('hud-live'), { cls: `phone mini ${i < 2 ? 'b' : 'y'}`, w: 270, x, y });
      const live = ph.el.querySelectorAll('img')[1];
      tick(t => { live.style.opacity = +(t > at('s8', 0.12)); });
      return ph.show(at('s7', 0.42) + i * 0.12, 0.2)
        .to(at('s8', 0.58) + i * 0.08, { x: fx, y: fy }, 1.5)
        .to(at('s10') + 0.1 + i * 0.06, { x: 960 + (x - 960) * 0.8, y: 460 + (y - 460) * 0.9 }, 1.5).hide(out).el;
    });
    const centre = el => { const m = new DOMMatrix(getComputedStyle(el).transform); return [m.e + el.offsetWidth / 2, m.f + el.offsetHeight / 2]; };
    // the backup: from the phone that is far away, over the internet, to the laptop
    const cloud = add('Internet backup', { cls: 'card', w: 380, x: 1500, y: 830, s: 0.9, style: 'text-align:center;font-size:38px;border-color:#ffb02e' });
    cloud.show(at('s9', 0.45), 0.2).hide(at('s10') - 0.15);
    // a Wi-Fi line shows while a phone is inside the ring; it breaks outside
    tick(t => {
      let lines = '';
      if (t > at('s7') && t < out + 0.2) {
        const on = clamp((t - at('s7', 0.12)) / 0.3) * clamp((out + 0.1 - t) / 0.2);
        const link = (x, y, o) => { lines += `<line x1="${HUB.x}" y1="${HUB.y + 60}" x2="${x}" y2="${y}" stroke="#39b4ff" stroke-width="5" opacity="${o}"/>`; };
        link(960, 600, on);
        phones.forEach(el => {
          const [x, y] = centre(el);
          const d = Math.hypot((x - 960) / 620, (y - 460) / 360);
          link(x, y, clamp((1.0 - d) / 0.1) * +el.style.opacity * on);
        });
        if (t > at('s9', 0.55) && t < at('s10') - 0.1) {
          const [x, y] = centre(phones[3]);
          lines += `<path d="M${x} ${y + 60}L1500 830L1110 740" fill="none" stroke="#ffb02e" stroke-width="6" stroke-dasharray="16 12" stroke-dashoffset="${-t * 60}"/>`;
        }
      }
      svg.innerHTML = lines;
    });
    laptop(add, 'mc-recap', 1.2, { y: 460, s: 0.9 }).show(at('s10', 0.56), 0.3).to(at('s10', 0.56), { s: 1 }, 0.6).hide(at('s11') - 0.2);
    endCard(add, at('s11'), 'Host a game day', 'Every step is on this page.', 'Part of Open BRX');
  },

  weapons({ add, at, tick }) {
    const art = (name, o) => add(`<img src="/photos/weapon-${name}.jpg" alt="">`, { cls: 'screen', w: 760, ...o });
    const NAMES = ['assault_rifle', 'sniper_rifle', 'shotgun', 'burst_rifle', 'energy_rifle', 'suppressor', 'amr', 'charge_rifle', 'toxin_rifle'];
    NAMES.forEach((name, i) => {
      art(name, { w: 480, x: 420 + (i % 3) * 540, y: 165 + Math.floor(i / 3) * 285 }).show(0.1 + i * 0.12, 0.25).to(at('w1', 0.5), { o: 0.25 }, 0.4).hide(at('w2') - 0.2);
    });
    add('Which one is best?', { cls: 'big', y: 470, style: 'font-size:150px' }).show(at('w1', 0.52), 0.2).hide(at('w2') - 0.2);

    // a health bar that loses one piece per hit, and the count of hits
    const health = (y, w, hits, from, every, show, out) => {
      const bar = add(`<div style="display:flex;gap:6px;height:64px">${'<i style="flex:1;border-radius:4px"></i>'.repeat(hits)}</div>`, { w, x: 960, y });
      bar.show(show, 0.2).to(out, { o: 0 }, 0.25);
      const pieces = bar.el.querySelectorAll('i');
      tick(t => pieces.forEach((p, i) => {
        const gone = t >= from + (hits - 1 - i) * every;
        p.style.background = gone ? '#1b2633' : '#3ddc84';
      }));
    };
    health(400, 1200, 6, at('w2', 0.4), 0.42, at('w2', 0.12), at('w3') - 0.2);
    add('Your health', { cls: 'ui muted', y: 310, style: 'font-size:46px' }).show(at('w2', 0.12)).hide(at('w3') - 0.2);
    add("You're down", { cls: 'big', y: 590, style: 'font-size:120px' }).show(at('w2', 0.86), 0.15).hide(at('w3') - 0.2);

    // one weapon: its picture, the hits it needs, and the catch
    const card = (line, name, title, hits, every, catchText, catchAt, out) => {
      art(name, { x: 540, y: 340 }).show(at(line) - 0.1, 0.25).hide(out);
      add(title, { cls: 'txt', x: 1370, y: 215, style: 'font-size:72px;width:760px' }).show(at(line) - 0.05).hide(out);
      add(`<b style="font-size:150px">${hits}</b> ${hits === 1 ? 'hit' : 'hits'}`, { cls: 'txt', x: 1370, y: 350, style: 'font-size:72px;width:760px' }).show(at(line, 0.3), 0.15).hide(out);
      add(catchText, { cls: 'ui', x: 1370, y: 495, style: 'font-size:46px;width:760px;color:#ffb02e' }).show(at(line, catchAt), 0.2).hide(out);
      health(720, 1540, hits, at(line, 0.36), every, at(line) - 0.05, out);
    };
    card('w3', 'assault_rifle', 'Assault rifle', 13, 0.1, 'Fires fast', 0.8, at('w4') - 0.2);
    card('w4', 'sniper_rifle', 'Sniper rifle', 2, 1.3, 'Reload after every shot', 0.6, at('w5') - 0.2);
    card('w5', 'shotgun', 'Shotgun', 3, 0.45, 'Best up close', 0.78, at('w6') - 0.2);
    big(add, at, 'w6', "There's no best weapon.", 'Just the right fight.', 0.55, at('w7') - 0.25);
    card('w7', 'rocket_launcher', 'Rocket launcher', 1, 1, 'Find it on the field', 0.7, at('w8') - 0.2);

    // the same rifle against more health
    art('assault_rifle', { w: 520, x: 960, y: 215 }).show(at('w8') - 0.1).hide(at('w9') - 0.2);
    const row = (hits, w, y, t) => {
      add(`<div style="display:flex;gap:6px;height:64px">${'<i style="flex:1;border-radius:4px;background:#3ddc84"></i>'.repeat(hits)}</div>`, { w, x: 260 + w / 2, y }).show(t, 0.25).hide(at('w9') - 0.2);
      add(`${hits} hits`, { cls: 'txt', x: 1680, y, style: 'font-size:64px;width:240px' }).show(t, 0.25).hide(at('w9') - 0.2);
    };
    row(13, 960, 520, at('w8', 0.06));
    row(17, 1255, 680, at('w8', 0.4));
    endCard(add, at('w9'), 'The arsenal', 'Every weapon, and the fight it is for.', 'Part of Open BRX');
  },
};
