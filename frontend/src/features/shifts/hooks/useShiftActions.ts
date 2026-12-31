import { useCallback } from 'react';
import { closeShift, moveCash, openShift } from 'api/cash/shifts.api';
import { useToastAction } from 'hooks/async/useToastAction';
import type { Shift } from 'types/cash/shifts';

/** Open, move cash in or out, close. Each resolves to the shift after the change, or null when it failed (the server's reason is shown). */
export function useShiftActions(onDone: () => void) {
  const { busy, run } = useToastAction();
  const act = useCallback(async (fn: () => Promise<Shift>, m: { success?: string; failure: string }): Promise<Shift | null> => {
    let result: Shift | null = null;
    const ok = await run(async () => { result = await fn(); }, m);
    if (ok) onDone();
    return ok ? result : null;
  }, [run, onDone]);
  return {
    busy,
    open: (float: number, pin: string) => act(() => openShift(float, pin), { success: 'Shift opened', failure: 'Could not open the shift' }),
    move: (m: { kind: 'in' | 'out'; amount: number; reason: string }, pin: string) => act(() => moveCash(m, pin), { success: 'Cash recorded', failure: 'Could not record the cash' }),
    close: (counted: number, note: string, pin: string) => act(() => closeShift(counted, note, pin), { failure: 'Could not close the shift' }),
  };
}
