// The words of the three explainer videos. One entry per spoken line; "|" splits a line into captions.
// `say` replaces the spoken text where the voice needs a different spelling. `big` shows the line as
// large type instead of a caption: keep it for one moment per video.
// A part that starts with "^" is spoken with no caption, because the picture already shows those words.
// `hold` adds seconds of quiet after a line, so the picture can finish.
// `poster` is the line, and the part of it, that gives the still picture before the video plays.
// `claims` are literal anchors: the render and the site tests fail when a page no longer says what a video says.
import fs from 'node:fs';
import path from 'node:path';

export const VIDEOS = {
  platform: {
    title: 'What is Open BRX?',
    poster: ['p3', 0.95],
    lines: [
      ['p1', "This is a BRX.|It's a laser tag gun you can buy and play with at home."],
      ['p2', "It's a great bit of kit. But on its own, nobody keeps score,|so you never really know who won."],
      ['p3', 'So we made two bits of free software.|The first one goes on your phone, and the phone clips onto the gun.'],
      ['p4', 'Now you can see your health and your ammo.|And when somebody gets you, it tells you who.'],
      ['p5', 'The second one goes on a laptop.|You pick a game, sort out the teams,|and start everybody at the same time.'],
      ['p6', "After that, the laptop's job is done for a while.|Each phone runs its own gun, so you can all spread out."],
      ['p7', 'Lose the Wi-Fi?|Keep playing.', { big: true }],
      ['p8', "When everyone's back, the phones hand in their scores,|and you find out who won."],
      ['p9', "It's free, it's open source,|and it never touches the software inside your gun."],
    ],
    claims: [
      ['docs/platform/platform.md', 'nobody keeps score for you'],
      ['docs/platform/platform.md', 'Who got you and how long until you redeploy'],
      ['docs/platform/platform.md', "Players walk out of the laptop's range and nothing stops"],
      ['docs/platform/platform.md', 'Wi-Fi is allowed to drop'],
      ['docs/platform/platform.md', 'Weapons go hot on all of them at the same second'],
      ['docs/platform/index.md', 'and the tagger firmware stays exactly as it shipped'],
    ],
  },
  manual: {
    title: 'What is the BRX manual?',
    poster: ['m4', 0.35],
    lines: [
      ['m1', "Say you've got a BRX. It's a laser tag gun,|with a headset that knows when you've been hit."],
      ['m2', 'One day you pull the trigger, and nothing happens.|^So where do you look?'],
      ['m3', "The answers are out there. They're just all over the place.|A PDF here, a video there, somebody's old post."],
      ['m4', 'So we put them in one manual.|How the gun works, how to play, and how to fix it.'],
      ['m5', "And it has one rule: a fact has to be confirmed first.|We test it on a real gun, or find it in an official document,|or it's something owners already agree on."],
      ['m6', "If we're not sure,|we leave it out.", { big: true }],
      ['m7', "So, back to that gun that won't fire.|You search for it, you work down the list,|and you get back to your game."],
      ['m8', "It's free, and anyone can read it.|And if you spot a mistake, you can help us fix it."],
    ],
    claims: [
      ['docs/manual/index.md', 'Confirmed facts only.'],
      ['docs/manual/index.md', 'A fact is bench-verified, in an official document, or uncontradicted community practice'],
      ['docs/manual/index.md', 'Open an issue or a pull request'],
      ['docs/manual/fix.md', `### "Won't fire"`],
    ],
  },
  mcp: {
    title: 'What is brx-mcp?',
    poster: ['c4', 0.99],
    lines: [
      ['c1', "This is a laser tag gun.|It has Bluetooth, so a computer can talk to it."],
      ['c2', "The catch is, it talks like this.|Which isn't much fun to read."],
      ['c3', "But an AI assistant doesn't mind that at all.|So we made a tool that connects the two.", { hold: 0.9 }],
      ['c4', 'Now you just ask, in normal words.|Which of my guns needs charging?|It finds them, checks every battery, and tells you.', { hold: 0.7 }],
      ['c5', "Or you say: I'm going to pull the trigger, tell me what you see.|And it waits, and it watches, and it tells you.", { hold: 0.9 }],
      ['c6', 'And the really risky one, a factory reset, is blocked.', { hold: 0.3 }],
      ['c7', 'Even if you|say please.', { big: true }],
      ['c8', "It's called brx-mcp. MCP is just the standard way|to give an assistant a new tool.", { say: "It's called B R X, M C P. M C P is just the standard way to give an assistant a new tool." }],
      ['c9', "It's free, and it runs on your own laptop."],
    ],
    claims: [
      ['docs/platform/index.md', 'brx-mcp also speaks MCP, the protocol AI agents use to call tools'],
      ['docs/platform/index.md', 'find the taggers, read the batteries'],
      ['mcp/brx_mcp/protocol.py', '"FACTORY": "factory restore'],
    ],
  },
};

export const plain = text => text.replaceAll('|', ' ').replaceAll('^', '');
export const transcript = id => VIDEOS[id].lines.map(([, text]) => plain(text));

// What a video says that the repo no longer says.
export function brokenClaims(id, repo) {
  return VIDEOS[id].claims
    .filter(([file, anchor]) => !fs.readFileSync(path.join(repo, file), 'utf8').includes(anchor))
    .map(([file, anchor]) => `${id}: ${file} no longer says "${anchor}"`);
}
