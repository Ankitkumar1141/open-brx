// The words of the explainer videos. One entry per spoken line; "|" splits a line into captions.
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
      ['m5', "And it has one rule: a fact has to be confirmed first.|We test it on a real gun, or find it in an official BRX manual,|or it's something owners already agree on."],
      ['m6', "If we're not sure,|we leave it out.", { big: true }],
      ['m7', "So, back to that gun that won't fire.|You search for it, you work down the list,|and you get back to your game."],
      ['m8', "It's free, and anyone can read it.|And if you spot a mistake, you can help us fix it."],
    ],
    claims: [
      ['docs/manual/index.md', 'Confirmed facts only.'],
      ['docs/manual/index.md', 'A fact is bench-verified, in an official BRX manual, or uncontradicted community practice'],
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
  host: {
    title: 'How do you host a match?',
    poster: ['h4', 0.2],
    lines: [
      ['h1', "Somebody has to run the game.|If that's you, don't worry. It's three steps."],
      ['h2', 'Step one: get everybody connected.|Each player has a gun, a headset,|and a phone on the same Wi-Fi as your laptop.'],
      ['h3', 'They scan the code on your screen,|and tap their own gun in the list.|Then, on the laptop, you put a name|to each gun.'],
      ['h4', 'Step two: pick a game.|Team Deathmatch is a good first one.|Choose how long it lasts, and load it.'],
      ['h5', "Everybody checks their weapon and taps ready.|If someone isn't ready, the laptop shows you who."],
      ['h6', 'Step three: send it to the guns, and start the countdown.|You get thirty seconds to walk to your side.'],
      ['h7', 'Now leave the laptop.|Go and play.', { big: true }],
      ['h8', "When it's over, come back to the laptop.|The scores come in, and you see who won."],
      ['h9', "One tip before you go.|Check that every headset is switched on.|It's the usual reason a gun won't join."],
      ['h10', 'The full guide is right here on this page.'],
    ],
    claims: [
      ['docs/platform/host.md', '**SET MY GUN** and then taps their own tagger'],
      ['docs/platform/host.md', 'Join each phone to the same Wi-Fi'],
      ['docs/platform/host.md', 'give a name to each new phone'],
      ['webapp/mc/src/screens/Armory.tsx', 'WHO CARRIES THIS?'],    // a phone that joined first: the host gives its gun a name
      ['docs/platform/install.md', 'scan the QR code your host shows at the field'],
      ['docs/platform/host.md', 'Team Deathmatch is a good first one'],
      ['docs/platform/host.md', 'The countdown is 30 seconds'],
      ['docs/platform/host.md', 'and then taps **READY UP**'],
      ['docs/platform/host.md', 'This is the single most common cause of'],
      ['docs/platform/run.md', 'Mission Control is setup, start and recap only.'],
    ],
  },
  setup: {
    title: 'How do you set up a game day?',
    poster: ['s4', 0.97],
    lines: [
      ['s1', "You've got some laser taggers, and your friends are on the way.|So let's get you ready. It's easier than it looks."],
      ['s2', "First problem: the taggers all look the same.|Even on your phone, the names look alike."],
      ['s3', "But every headset has a code on a sticker.|So you give the tagger that same code as its name,|and you put it on a label."],
      ['s4', 'You do that once, at home.|And now the headset, the tagger, the phone and the laptop|all say the same thing.', { hold: 0.5 }],
      ['s5', 'Grab any gun.|Find its headset.', { big: true }],
      ['s6', "Next up, the Wi-Fi. You need a small router,|and it doesn't need any internet.|Put it in the middle of the field, up high."],
      ['s7', "Your laptop joins it, and so does every phone.|That's how they find each other."],
      ['s8', "Then you start the game, and here's the nice part.|The phones run it, not the laptop.|So if you run out of range, you just keep playing."],
      ['s9', 'And if your laptop does have internet,|a phone with mobile data can use that as a backup.'],
      ['s10', 'At the end, everybody walks back to the laptop.|The scores come in, and you see who won.'],
      ['s11', "Every step is on this page.|Do the codes first, and the rest is quick."],
    ],
    claims: [
      ['docs/platform/host.md', 'every tagger looks the same, and on your phone the names look alike'],
      ['docs/platform/host.md', 'headset already has a code on a sticker'],
      ['docs/platform/host.md', 'Do this once at home'],
      ['docs/platform/host.md', '**stick the label on the tagger**'],
      ['docs/platform/host.md', 'It needs **no internet**'],
      ['docs/platform/host.md', '**middle of the field, up high**'],
      ['docs/manual/dev.md', 'so `Tactix2-XXXX` from the factory'],
      ['docs/platform/host.md', 'Each phone runs its own tagger, so the match goes on with no Wi-Fi'],
      ['docs/platform/host.md', 'over mobile data, when it is too far from the'],
      ['docs/platform/host.md', 'Internet at the laptop'],
      ['docs/platform/host.md', 'Walk back to the laptop, all of you'],
    ],
  },
  weapons: {
    title: 'Which weapon is best?',
    poster: ['w1', 0.95],
    lines: [
      ['w1', 'Everybody asks the same question.|Which weapon is the best one?'],
      ['w2', "Here's how it works. Every hit takes a bite out of your health.|When it's all gone, you're down."],
      ['w3', 'With the assault rifle, that takes thirteen hits.|It sounds like a lot, but it fires fast.', { hold: 0.3 }],
      ['w4', 'The sniper rifle only needs two.|But after every shot, you have to reload.', { hold: 0.3 }],
      ['w5', 'The shotgun needs three, and it gets there quickly.|But it works best up close.', { hold: 0.3 }],
      ['w6', "There's no best weapon.|Just the right fight.", { big: true }],
      ['w7', 'Well, there is a rocket launcher. One hit, and you\'re down.|But nobody starts with it. You have to find it on the field.'],
      ['w8', 'And if you want longer fights, the host gives everybody more health.|The weapons stay the same. It just takes more hits.'],
      ['w9', "They're all on this page.|Pick one you like the look of."],
    ],
    claims: [
      ['docs/platform/arsenal.md', 'there an assault rifle takes 13 hits'],
      ['docs/platform/arsenal.md', 'The same rifle takes 17 hits if the host raises the pool to 150'],
      ['docs/platform/arsenal.md', 'has to be found on the field rather than chosen'],
    ],
    // the numbers that the words and the pictures give: [weapon_id, fields of mcp/brx_mcp/mc/weapons.json]
    weapons: [
      ['assault_rifle', { htk: 13 }], ['sniper_rifle', { htk: 2, mag: 1 }],
      ['shotgun', { htk: 3, range_band: 'close' }], ['rocket_launcher', { htk: 1, pickup_only: true }],
    ],
  },
};

export const plain = text => text.replaceAll('|', ' ').replaceAll('^', '');
export const transcript = id => VIDEOS[id].lines.map(([, text]) => plain(text));

// What a video says that the repo no longer says. The render and the site tests both refuse it.
export function brokenClaims(id, repo) {
  const read = file => fs.readFileSync(path.join(repo, file), 'utf8');
  const { claims, weapons = [] } = VIDEOS[id];
  const broken = claims.filter(([file, anchor]) => !read(file).includes(anchor)).map(([file, anchor]) => `${id}: ${file} no longer says "${anchor}"`);
  const { weapons: catalogue } = weapons.length ? JSON.parse(read('mcp/brx_mcp/mc/weapons.json')) : {};
  for (const [weapon, fields] of weapons) for (const [field, value] of Object.entries(fields)) {
    const now = catalogue.find(w => w.weapon_id === weapon)?.[field];
    if (now !== value) broken.push(`${id}: ${weapon} ${field} is ${now}, and the video says ${value}`);
  }
  return broken;
}
