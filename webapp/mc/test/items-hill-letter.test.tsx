// A94: each Domination hill's ITEMS card leads with the letter the station and the HUD show, so the host carries A, B
// and C to the right places. A station with no letter (KOTH, an older MC) keeps its old title.
import { describe, expect, it } from 'vitest';
import { Armory } from '../src/screens/Armory';
import { MockBackend } from '../src/mock/backend';
import { StoreCtx } from '../src/store';
import { makeStore, mount } from './harness';
import type { StationView } from '../src/api/types';

describe('A94: the hill letter on the ITEMS card', () => {
  it('a lettered hill reads HILL B with its letter large; one without keeps CONTROL 11', async () => {
    const api = new MockBackend();
    const st = await api.getState();
    const proto = st.stations![0];
    const hill = (node_id: string, id: number, letter?: string): StationView =>
      ({ ...proto, node_id, assigned: { kind: 'control', team: 255, id, threshold: 0, at: id }, armed: null, attention: [], ...(letter ? { letter } : {}) });
    const m = await mount(<StoreCtx.Provider value={makeStore({ state: { ...st, stations: [hill('h-a', 12, 'B'), hill('h-b', 11)] }, view: 'muster' })}><Armory /></StoreCtx.Provider>);
    expect(m.find('[data-station-letter="h-a"]')[0]?.textContent).toBe('B');
    expect(m.find('[data-station-title="h-a"]')[0]?.textContent).toBe('HILL B');
    expect(m.find('[data-station-letter="h-b"]')).toHaveLength(0);
    expect(m.find('[data-station-title="h-b"]')[0]?.textContent).toBe('CONTROL 11');
    m.unmount();
  });
});
