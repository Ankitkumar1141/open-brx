// The setup view of a utility phone that Mission Control has not armed (design A, Tony 2026-12-27): what this phone is,
// whether it is linked, and what to do next. Pure text choice here; utility.js paints it.

/** The stepper's stops in dBm, tightest first: each tap moves to the next one, so the word always changes. */
const REACH_STOPS = [-54, -64, -74, -84, -92];
export function reachStep(dbm, wider) {
  const stops = wider ? REACH_STOPS.filter(v => v < dbm) : REACH_STOPS.filter(v => v > dbm).reverse();
  return stops.find(v => reachWord(v) !== reachWord(dbm)) ?? dbm;
}
/** The radius as a plain word, for the stepper. The number itself is behind DETAILS. */
export function reachWord(dbm) {
  if (dbm > -58) return 'VERY TIGHT';
  if (dbm > -68) return 'TIGHT';
  if (dbm >= -80) return 'NORMAL';
  if (dbm >= -88) return 'WIDE';
  return 'VERY WIDE';
}

export function setupModel({ live, linked, everLinked, kindLabel, id, teamName, follows, canAdvertise, form, qr, notice }) {
  const title = live ? kindLabel : 'UTILITY PHONE';
  const sub = live ? `STATION ${id}${teamName ? ` · ${teamName}` : ''} · STARTED BY HAND` : `NO ROLE YET · STATION ${id}`;
  let next;
  if (!canAdvertise) next = 'This phone cannot advertise. Check that Bluetooth is on.';
  else if (notice) next = notice;
  else if (qr) next = 'In Mission Control, open ARMORY, tap SHOW QR CODES and point the camera at the code.';
  else if (follows != null) next = `Running by hand. It follows the players in game ${follows}.`;
  else if (live) next = linked || everLinked ? 'Players may ignore it. Arm it in Mission Control before the match.' : 'Running by hand, with no Mission Control.';
  else if (form && !linked) next = 'Scan the QR code in Mission Control, or type the address.';
  else if (!linked) next = 'Join the same Wi-Fi as Mission Control, or scan its QR code.';
  else next = 'In Mission Control, open ARMORY. Under ITEMS, tap ASSIGN + ARM.';
  return { title, sub, next };
}
