import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { CommandBar } from '../src/frame/CommandBar';
import { StoreCtx, type Store } from '../src/store';
import { WifiCode, useFieldWifi } from '../src/ui/WifiJoin';
import { demo, fixtureApi, makeStore, mount } from './harness';

// the real encoder draws on a canvas, which this DOM does not have; test/e2e/wifi-qr.mjs decodes the real codes
vi.mock('qrcode', () => ({ default: { create: () => ({ version: 4 }),
  toDataURL: async (text: string) => `data:text/plain,${encodeURIComponent(text)}` } }));

async function openWindow(qr: () => Promise<unknown>) {
  const d = await demo();
  const api = fixtureApi({ getFieldWifi: async () => ({ ssid: 'FieldNet', set: true, open: false }), getFieldWifiQr: qr as never });
  const m = await mount(<StoreCtx.Provider value={makeStore(d, { api })}><CommandBar /></StoreCtx.Provider>);
  await m.click('☰');
  await m.click('Field Wi-Fi');
  return m;
}

describe('Wi-Fi join code', () => {
  it('draws the name and the no-password line from the same answer as the code', async () => {
    const m = await openWindow(async () => ({ payload: 'WIFI:T:nopass;S:Renamed;;', ssid: 'Renamed', open: true }));
    await m.click('SHOW WI-FI CODE');
    expect(m.find('[data-testid="wifi-name"]')[0].textContent).toBe('Renamed');
    expect(m.find('[data-testid="field-wifi-panel"]')[0].textContent).toContain('OPEN NETWORK, NO PASSWORD');
    await m.click('PRINT JOIN SHEET');
    const sheet = document.querySelector('[data-testid="join-sheet"]')!;
    expect(sheet.textContent).toContain('Network: Renamed');
    expect(sheet.textContent).toContain('No password is needed.');
    m.unmount();
  });

  it('says so when nothing is saved any more', async () => {
    const m = await openWindow(async () => ({ payload: null, ssid: null, open: false }));
    await m.click('SHOW WI-FI CODE');
    expect(m.find('[role="alert"]').some(x => x.textContent === 'No Wi-Fi is saved. Save it again.')).toBe(true);
    m.unmount();
  });

  it('hides a shown code and an open sheet after a reconnect or a new token', async () => {
    const d = await demo();
    const api = fixtureApi({ getFieldWifiQr: async () => ({ payload: 'WIFI:T:nopass;S:Field;;', ssid: 'Field', open: true }) });
    const view = (over: Partial<Store>) =>
      <StoreCtx.Provider value={makeStore(d, { api, ...over })}><WifiCode name="Field" open /></StoreCtx.Provider>;
    for (const over of [{ connected: false }, { tokenVersion: 1 }]) {
      const m = await mount(view({}));
      await m.click('SHOW WI-FI CODE');
      await m.click('PRINT SHEET');
      expect(m.find('[data-testid="wifi-qr"]')).toHaveLength(1);
      expect(document.querySelector('[data-testid="join-sheet"]')).not.toBeNull();
      await act(async () => { await m.update(view(over)); });
      expect(m.find('[data-testid="wifi-qr"]')).toHaveLength(0);
      expect(document.querySelector('[data-testid="join-sheet"]')).toBeNull();
      m.unmount();
    }
  });

  it('drops an answer that was on its way when the link changed', async () => {
    const d = await demo();
    let answer: (v: unknown) => void = () => {};
    const api = fixtureApi({ getFieldWifiQr: (() => new Promise(r => { answer = r; })) as never });
    const view = (over: Partial<Store>) =>
      <StoreCtx.Provider value={makeStore(d, { api, ...over })}><WifiCode name="Field" open={false} /></StoreCtx.Provider>;
    for (const button of ['SHOW WI-FI CODE', 'PRINT SHEET']) {
      const m = await mount(view({}));
      await m.click(button);
      await act(async () => { await m.update(view({ tokenVersion: 1 })); });
      await act(async () => { answer({ payload: 'WIFI:T:WPA;S:Field;P:old-password;;', ssid: 'Field', open: false }); });
      expect(m.find('[data-testid="wifi-qr"]')).toHaveLength(0);
      expect(document.querySelector('[data-testid="join-sheet"]')).toBeNull();
      expect(m.find('button').every(b => !(b as HTMLButtonElement).disabled)).toBe(true);
      m.unmount();
    }
  });

  it('reads the saved name again after a reconnect and after a new token', async () => {
    const d = await demo();
    let fail = true;
    const api = fixtureApi({ getFieldWifi: async () => {
      if (fail) throw new Error('down');
      return { ssid: 'FieldNet', set: true, open: false };
    } });
    const Probe = () => { const w = useFieldWifi(); return <p>{w.status?.ssid ?? w.error}</p>; };
    const view = (over: Partial<Store>) =>
      <StoreCtx.Provider value={makeStore(d, { api, ...over })}><Probe /></StoreCtx.Provider>;

    for (const [before, after] of [[{ connected: false }, { connected: true }], [{ tokenVersion: 0 }, { tokenVersion: 1 }]]) {
      fail = true;
      const m = await mount(view(before));
      expect(m.text()).toContain('down');
      fail = false;
      await act(async () => { await m.update(view(after)); });
      expect(m.text()).toContain('FieldNet');
      m.unmount();
    }
  });
});
