import { useCallback, useEffect, useState } from 'react';
import { getPrintRules, setPrintRule } from 'api/restaurant/print.api';
import { errorMessage } from 'api/errors';
import { EVENTS } from 'config/events';
import { useRefetchOnReconnect } from 'realtime/useRefetchOnReconnect';
import { useSocketEvent } from 'realtime/useSocketEvent';
import { useToast } from 'state/toast/useToast';
import type { TicketKind, TicketRules } from 'types/restaurant/print';

/** Which kinds of ticket this kitchen prints, kept live. Null until loaded (or while printing is off). */
export function usePrintRules(enabled: boolean, kitchenId: number | null) {
  const [rules, setRules] = useState<TicketRules | null>(null);
  const toast = useToast();

  const load = useCallback(() => {
    if (!enabled) return undefined;
    const ctrl = new AbortController();
    getPrintRules(kitchenId, ctrl.signal).then(setRules).catch(() => undefined);
    return () => ctrl.abort();
  }, [enabled, kitchenId]);
  useEffect(load, [load]);
  useSocketEvent(EVENTS.kitchensUpdated, () => { load(); });
  useRefetchOnReconnect(() => { load(); });

  const toggle = useCallback((kind: TicketKind) => {
    if (!rules) return;
    setPrintRule(kitchenId, kind, !rules[kind]).then(setRules).catch((e: unknown) => toast(errorMessage(e, 'Could not change the ticket setting'), 'error'));
  }, [rules, kitchenId, toast]);

  return { rules, toggle };
}
