// docs/announcer.md "The three lanes" (F351/F352, Tony 2026-09-24): the HUD's alert timings, one owner for the engine
// (which decides when a spree ends) and the HUD (which draws and fades each lane).
export const LANE_HERO_MS = 2500;    // the HERO (my kill, my newest medal) stays this long after the last kill
export const LANE_FEED_MS = 4000;    // a FEED row (a down, a pickup, any other alert) lives this long
export const LANE_LEAD_MS = 4000;    // the lead badge is an announcement: it stays this long, then fades out (Tony 2026-12-30, F734)
export const LANE_SETTLE_MS = 4000;  // the hill badge dims after this
export const LANE_HILL_CLEAR_MS = 8000; // ...and clears after this
export const LANE_FADE_MS = 300;     // the fade-out of a lane item (the CSS transition of `.out`)
// F368: when the REDEPLOYED takeover gives up the centre (its fade starts): at least 1.7 s, or the weapon delay (a timed
// respawn holds the trigger) plus 0.4 s. ARCH-2: the engine applies it (`_redeployUntil`) and publishes the end in
// `state().presented.takeover`; the HUD fades the card at that end.
export const redeployOutMs = armingMs => Math.max(1700, (Number(armingMs) || 0) + 400);
