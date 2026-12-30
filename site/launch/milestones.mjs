// The short story on the launch page. `src` works as in features.mjs: the file must still hold the words.
const LOG = 'docs/experiment-log/';
export const MILESTONES = [
  { date: '2026-08-23', title: 'First contact', text: 'A PC finds a stock BRX over Bluetooth and talks to it.', src: [LOG + '2026-08.md#first contact day'] },
  { date: '2026-08-25', title: 'First game', text: 'Our own rules run on real taggers.', src: [LOG + '2026-08.md#FIRST LIVE M0 GAME'] },
  { date: '2026-08-30', title: 'First full match', text: 'Two phones, two taggers, one laptop. Five minutes, 126 hits, one winner.', src: [LOG + '2026-08.md#**12 kills, 126 landed hits'] },
  { date: '2026-09-12', title: 'Off the Wi-Fi', text: 'A phone on mobile data plays three matches.', src: [LOG + '2026-09.md#the Pixel 10 on cellular played three FFA matches'] },
  { date: '2026-10-17', title: 'Four matches, thirteen bugs', text: 'King of the Hill goes outdoors. We write down every fault and start fixing.', src: ['docs/field-2026-10-17.md#Tony ran four real matches on 2026-10-17 and reported thirteen problems'] },
  { date: '2026-12-06', title: 'Eight matches in a day', text: 'Four phones, eight matches. A tagger stopped four times, and we still want to know why.', src: [LOG + '2026-12.md#Tony hosted eight 5-minute matches outdoors: MC on the MacBook, four Pixels', 'docs/platform/features.md#four times in eight matches'] },
];
