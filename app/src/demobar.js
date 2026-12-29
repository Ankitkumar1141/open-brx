// The way out of the demo (bench 2026-12-29). `?demo` is a full reload with no back button, and an App Store reviewer has
// no keyboard. The bar is in `#stage`, above `#frame`, so it covers nothing the HUD shows; `.demo` on the stage makes room
// for it and the HUD scales into what is left. The stage harness (`?demo&stage=`) predicts the phone screen: no bar there.

/** @param {{doc:any, loc:any, platform:string, refit:() => void}} o  `platform`: Capacitor's ('web', 'ios', 'android').
 *  @returns {boolean} true when this is a demo and the bar is up. */
export function installDemoBar({ doc, loc, platform, refit }) {
  const q = new URLSearchParams(loc.search);
  if (!q.has('demo') || q.has('stage')) return false;
  const stage = doc.getElementById('stage'), exit = doc.getElementById('exitdemo');
  if (!stage || !exit) return false;
  stage.classList.add('demo');
  if (platform === 'android') stage.classList.add('osbar');   // Android draws its status bar over the web view (hud.fit)
  exit.onclick = () => loc.replace(loc.pathname);   // the same page with no query: the normal start screen
  refit();
  return true;
}
