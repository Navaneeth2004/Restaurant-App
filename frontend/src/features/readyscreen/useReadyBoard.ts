import { useEffect, useRef, useState } from 'react';
import { isApiError } from 'api/errors';
import { getReadyBoard } from 'api/restaurant/kiosk.api';
import { READY_SCREEN_REFRESH_MS } from 'config/constants';
import { playReady } from 'lib/browser/sound';
import type { ReadyBoard } from 'types/restaurant/kiosk';

export interface ReadyState { board: ReadyBoard | null; invalid: boolean; offline: boolean }

/** Asks the server for the board every few seconds (the page has no login, so no live socket). A token that just turned ready chimes once when `sound` is on. */
export function useReadyBoard(token: string, sound: boolean): ReadyState {
  const [state, setState] = useState<ReadyState>({ board: null, invalid: false, offline: false });
  const seen = useRef<ReadonlySet<string> | null>(null);
  const soundOn = useRef(sound);
  soundOn.current = sound;

  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    const ctrl = new AbortController();
    const tick = async (): Promise<void> => {
      try {
        const board = await getReadyBoard(token, ctrl.signal);
        if (!live) return;
        const fresh = board.ready.filter(id => !seen.current?.has(id));
        if (seen.current && fresh.length > 0 && soundOn.current) playReady();
        seen.current = new Set(board.ready);
        setState({ board, invalid: false, offline: false });
      } catch (e) {
        if (!live) return;
        if (isApiError(e) && (e.status === 404 || e.code === 'feature_disabled')) setState(s => ({ ...s, invalid: true }));
        else setState(s => ({ ...s, offline: true }));
      }
      if (live) timer = setTimeout(() => { void tick(); }, READY_SCREEN_REFRESH_MS);
    };
    void tick();
    return () => { live = false; clearTimeout(timer); ctrl.abort(); };
  }, [token]);

  return state;
}
