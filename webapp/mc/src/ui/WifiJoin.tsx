/** The Wi-Fi join code (ARMORY step 1 and the Field Wi-Fi window) and the printable join sheet. */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { MC_RESTART_CMD } from '../alerts';
import { useStore } from '../store';
import { F, T } from '../tokens';
import type { FieldWifiStatus } from '../api/types';
import { ItemChip } from './Compact';

/** The public download page. It does not change between sessions, so the printed sheet can carry it. */
export const DOWNLOAD_PAGE = 'https://open-brx.iamrossi.workers.dev/download/';
const CHANGED = 'mc-field-wifi-changed';
/** The window calls this after SAVE or CLEAR, so every code on screen is hidden and read again. */
export const fieldWifiChanged = () => window.dispatchEvent(new Event(CHANGED));

export type FieldWifiView = { status: FieldWifiStatus | null; error: string; rev: number };

/** The saved name (never the password). `rev` moves at each change, to remount (and so hide) a shown code. */
export function useFieldWifi(): FieldWifiView {
  const { api, connected, tokenVersion } = useStore();
  const [rev, setRev] = useState(0);
  const [status, setStatus] = useState<FieldWifiStatus | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const on = () => setRev(r => r + 1);
    window.addEventListener(CHANGED, on);
    return () => window.removeEventListener(CHANGED, on);
  }, []);
  useEffect(() => {
    let live = true;
    api.getFieldWifi().then(r => { if (live) { setStatus(r); setError(''); } })
      .catch(e => { if (live) setError((e as Error).message); });
    return () => { live = false; };
  }, [api, rev, connected, tokenVersion]);   // a failed read is not the last word
  return { status, error, rev };
}

/** The 4 modules of white that a scanner needs are inside the image, whatever surrounds it. */
const qrImage = (text: string, version?: number) => QRCode.toDataURL(text, { margin: 4, width: 560, version,
  errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } });

/** The sheet's two codes at one QR version, so their squares print at one size. */
async function sheetImages(payload: string) {
  const version = Math.max(...[DOWNLOAD_PAGE, payload].map(t => QRCode.create(t, { errorCorrectionLevel: 'M' }).version));
  const [image, app] = await Promise.all([qrImage(payload, version), qrImage(DOWNLOAD_PAGE, version)]);
  return { image, app };
}

export const wifiButton = { minHeight: 44, padding: '8px 16px', cursor: 'pointer', background: 'transparent',
  border: `1px solid ${T.line2}`, color: T.ink, font: F.chk(700, 11), letterSpacing: '.2em' };

const primary = { ...wifiButton, background: T.acc, border: `1px solid ${T.acc}`, color: T.accInk };

type Code = { image: string; name: string; open: boolean };
type Sheet = Code & { app: string };

/** Hidden until the host presses SHOW: this screen can be on a TV. PRINT opens the sheet without a SHOW.
 *  `printFirst` (the Field Wi-Fi window, after SAVE): printing the sheet is the main button. */
export function WifiCode({ name, open, printFirst = false }: { name: string; open: boolean; printFirst?: boolean }) {
  const { api, connected, tokenVersion } = useStore();
  const [shown, setShown] = useState<Code | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [older, setOlder] = useState(false);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const view = shown ?? { name, open };   // a code on screen keeps the name and the line it was read with

  // A reconnect or a new token: the password can be another one now, so nothing read before stays or arrives.
  const epoch = useRef(0);
  useEffect(() => {
    setShown(null); setSheet(null); setBusy(false); setError(''); setOlder(false);
    return () => { epoch.current++; };
  }, [connected, tokenVersion]);

  /** Read the code, draw it and `put` it with its name, or say why not. */
  async function read<T extends { image: string }>(draw: (payload: string) => Promise<T>, put: (code: T & { name: string; open: boolean }) => void) {
    const at = epoch.current;
    const live = () => at === epoch.current;
    setBusy(true); setError(''); setOlder(false);
    try {
      const r = await api.getFieldWifiQr();
      const drawn = r.payload ? await draw(r.payload) : null;
      if (!live()) return;
      if (drawn) put({ ...drawn, name: r.ssid ?? '', open: r.open });
      else {
        setError('No Wi-Fi is saved. Save it again.');
        fieldWifiChanged();   // another console cleared it
      }
    } catch (e) {
      if (!live()) return;
      if ((e as { status?: number }).status === 404) setOlder(true);
      else setError((e as Error).message);
    } finally { if (live()) setBusy(false); }
  }

  const grow = { flex: '1 1 150px' };
  const toggle = <button key="toggle" type="button" disabled={busy} style={{ ...wifiButton, ...grow }}
    onClick={() => { if (shown) setShown(null); else void read(async p => ({ image: await qrImage(p) }), setShown); }}>{shown ? 'HIDE' : 'SHOW WI-FI CODE'}</button>;
  const print = <button key="print" type="button" disabled={busy} style={{ ...(printFirst ? primary : wifiButton), ...grow }}
    onClick={() => void read(sheetImages, setSheet)}>{printFirst ? 'PRINT JOIN SHEET' : 'PRINT SHEET'}</button>;

  return (
    <div style={{ alignSelf: 'stretch', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <div data-testid="wifi-name" style={{ font: F.chk(700, 15), color: T.ink, textAlign: 'center', wordBreak: 'break-word' }}>{view.name}</div>
      {view.open && <div style={{ font: F.mono(500, 11), letterSpacing: '.1em', color: T.dim }}>OPEN NETWORK, NO PASSWORD</div>}
      {shown && <>
        <div style={{ width: 'min(260px, 100%)', background: '#ffffff', lineHeight: 0 }}>
          <img data-testid="wifi-qr" src={shown.image} alt="Wi-Fi join code" style={{ display: 'block', width: '100%', imageRendering: 'pixelated' }} />
        </div>
        <div style={{ font: F.mono(500, 11), letterSpacing: '.1em', color: T.ink, textAlign: 'center' }}>SCAN WITH THE PHONE CAMERA</div>
      </>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignSelf: 'stretch' }}>{printFirst ? [print, toggle] : [toggle, print]}</div>
      {older && <ItemChip id="armory-wifi-qr-older" short="MC older than console" icon="warn"
        detail={<>Restart MC (<code>{MC_RESTART_CMD}</code>) to get the Wi-Fi code.</>} />}
      {error && <p role="alert" style={{ margin: 0, color: T.bad, font: F.chk(600, 12) }}>{error}</p>}
      {sheet && <JoinSheet wifi={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
}

/** A sheet for the muster table. It holds only what stays good from day to day: no Mission Control join code,
 *  which carries this laptop's address and this session's secret. */
function JoinSheet({ wifi, onClose }: { wifi: Sheet; onClose: () => void }) {
  const actions = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Capture phase: Escape closes the sheet only, and Tab stays on its two buttons.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' && e.key !== 'Tab') return;
      e.stopPropagation();
      if (e.key === 'Escape') { onClose(); return; }
      const [print, close] = Array.from(actions.current?.querySelectorAll('button') ?? []);
      e.preventDefault();
      (document.activeElement === close ? print : close).focus();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  return createPortal(
    <div className="join-sheet" role="dialog" aria-modal="true" aria-label="Join sheet" data-testid="join-sheet" onClick={e => e.stopPropagation()}>
      <div className="join-sheet-actions" ref={actions}>
        <button type="button" onClick={() => window.print()}>PRINT</button>
        <button type="button" autoFocus onClick={onClose}>CLOSE</button>
      </div>
      <div className="join-sheet-page">
        <header>
          <div className="join-sheet-mark">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4H4v16h4M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm0 5v8m-4-4h8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            <span>OPEN BRX<b>/</b></span>
          </div>
          <h1>JOIN THE GAME</h1>
        </header>
        <div className="join-sheet-columns">
          <section data-testid="sheet-step-1">
            <h2>1. GET THE APP</h2>
            <img data-testid="sheet-app-qr" src={wifi.app} alt="app download code" />
            <p className="join-sheet-strong">Already have Open BRX? Skip to step 2.</p>
            <p className="join-sheet-small">{DOWNLOAD_PAGE.replace(/^https:\/\/|\/$/g, '')}</p>
          </section>
          <section data-testid="sheet-step-2">
            <h2>2. JOIN THE WI-FI</h2>
            <img data-testid="sheet-wifi-qr" src={wifi.image} alt="Wi-Fi join code" />
            <p className="join-sheet-strong join-sheet-net">Network: {wifi.name}</p>
            <p>Scan with the phone camera, then tap to join.{wifi.open ? ' No password is needed.' : ''}</p>
            <p>If the phone says the network has no internet, stay connected.</p>
          </section>
        </div>
        <section className="join-sheet-band" data-testid="sheet-step-3">
          <h2>3. OPEN THE APP</h2>
          <p>It finds the game by itself.</p>
        </section>
      </div>
    </div>, document.body);
}
