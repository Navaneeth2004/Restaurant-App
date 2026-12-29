import { useCallback, useState } from 'react';
import { deliverOrder, markOrderReady } from 'api/restaurant/orders.api';
import PillTabs from 'components/layout/PillTabs';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import Icon from 'components/ui/base/Icon';
import { DEFAULT_OVERDUE_MINS } from 'config/constants';
import { useNow } from 'hooks/time/useNow';
import { minutesSince } from 'lib/format/local-time';
import { useSettings } from 'state/settings/useSettings';
import AlertBar from '../alerts/AlertBar';
import { useAlertPrefs } from '../alerts/useAlertPrefs';
import PrintStation from '../print/PrintStation';
import { usePrintRules } from '../print/usePrintRules';
import { additionsForKitchen, cancellationsForKitchen, mainKitchenId, ordersForKitchen } from '../hooks/kitchen-filter';
import { useDeliver } from '../hooks/useDeliver';
import { useKitchenOrders } from '../hooks/useKitchenOrders';
import { useKitchens } from '../hooks/useKitchens';
import AdditionCard from './AdditionCard';
import CancellationCard from './CancellationCard';
import KitchenHeader from './KitchenHeader';
import MoveCard from './MoveCard';
import OrderCard from './OrderCard';

/**
 * One kitchen screen. With two or more kitchens a pill bar picks which one this screen shows (only its own items);
 * with one or none nothing changes: every order is shown and "Mark Delivered" delivers it.
 */
export default function KitchenView() {
  const { prefs, toggle } = useAlertPrefs();
  const { orders: allOrders, additions: allAdditions, cancellations: allCancellations, moves, dismissMove, loading, error, reload, dispatch } = useKitchenOrders(prefs);
  const kitchens = useKitchens();
  const settings = useSettings();
  const nowMs = useNow(15_000);
  const [picked, setPicked] = useState<number | null>(null);
  const paper = settings.kot_paper_mm === '80' ? '80' : '58';
  const overdueMins = Number.parseInt(settings.kitchen_overdue_mins ?? '', 10) || DEFAULT_OVERDUE_MINS;

  const multi = kitchens.length > 1;
  const mainId = mainKitchenId(kitchens);
  const current = multi ? (kitchens.find(k => k.id === picked)?.id ?? mainId ?? kitchens[0].id) : null;
  const orders = current === null ? allOrders : ordersForKitchen(allOrders, current, mainId);
  // a switched-off alert is only hidden here: its data is still collected, so switching it back on shows it again
  const additions = !prefs.additions ? [] : current === null ? allAdditions : additionsForKitchen(allAdditions, current, mainId);
  const cancellations = !prefs.cancellations ? [] : current === null ? allCancellations : cancellationsForKitchen(allCancellations, current, mainId);

  const shownMoves = !prefs.moves ? [] : moves.filter(m => m.orderIds.some(id => orders.some(o => o.id === id)));

  // a kitchen that does not use printed tickets keeps the screen, whatever the restaurant chose
  const usesKot = current === null || kitchens.find(k => k.id === current)?.kot_enabled !== 0;
  const output = usesKot ? settings.kitchen_output ?? 'screen' : 'screen';
  const printRules = usePrintRules(output !== 'screen', current);

  const delivered = useCallback((orderId: string) => dispatch({ type: 'delivered', orderId }), [dispatch]);
  const finish = useCallback(async (orderId: string): Promise<void> => {
    if (current === null) { await deliverOrder(orderId); delivered(orderId); return; }
    const r = await markOrderReady(orderId, current);
    if (r.delivered) delivered(orderId); else dispatch({ type: 'order', order: r.order });
  }, [current, delivered, dispatch]);
  const { deliveringId, deliver } = useDeliver(finish, multi ? 'Marked ready' : 'Order delivered');

  const overdue = orders.filter(o => minutesSince(o.created_at, nowMs) > overdueMins).length;
  const empty = orders.length === 0 && additions.length === 0 && cancellations.length === 0 && shownMoves.length === 0;

  if (loading && allOrders.length === 0 && !error) return <PageSpinner />;

  const pills = multi ? (
    <div className="flex-shrink-0 px-4 py-2.5 border-b border-surface-border bg-surface-card/50">
      <PillTabs label="Kitchens" active={String(current)} onSelect={key => setPicked(Number(key))}
        tabs={kitchens.map(k => ({ key: String(k.id), label: `${k.name} (${ordersForKitchen(allOrders, k.id, mainId).length})` }))} />
    </div>
  ) : null;

  return (
    <div className="flex h-full overflow-hidden">
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {pills}
        {output !== 'screen' && <PrintStation kitchenId={current} paper={paper} fullScreen={output === 'kot'} />}
        {output !== 'kot' && <KitchenHeader active={orders.length} additions={additions.length} cancellations={cancellations.length} overdue={overdue} nowMs={nowMs} />}
        {output !== 'kot' && <div className="flex-1 overflow-y-auto p-4">
          {error ? <div className="mb-4"><ErrorNotice error={error} onRetry={reload} fallback="Could not load orders" /></div> : null}
          {empty && !error ? (
            <div className="flex flex-col items-center justify-center h-full">
              <div className="w-20 h-20 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mb-4 text-emerald-500">
                <Icon name="check" className="w-9 h-9" strokeWidth={1.5} />
              </div>
              <p className="font-bold text-white text-lg">All caught up</p>
              <p className="text-zinc-500 text-sm mt-1">No active orders</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {shownMoves.map(m => <MoveCard key={m.id} move={m} onDismiss={dismissMove} />)}
              {cancellations.map(c => <CancellationCard key={c.id} cancellation={c} onDismiss={id => dispatch({ type: 'dismiss-cancellation', id })} />)}
              {additions.map(a => <AdditionCard key={a.id} addition={a} nowMs={nowMs} onDismiss={id => dispatch({ type: 'dismiss-addition', id })} />)}
              {orders.map(o => <OrderCard key={o.id} order={o} nowMs={nowMs} overdueMins={overdueMins} delivering={deliveringId === o.id}
                doneLabel={multi ? 'Mark ready' : undefined} onDeliver={id => { void deliver(id); }} />)}
            </div>
          )}
        </div>}
      </div>
      <AlertBar prefs={prefs} onToggle={toggle} screen={output !== 'kot'} tickets={output !== 'screen' && printRules.rules ? { rules: printRules.rules, onToggle: printRules.toggle } : null} />
    </div>
  );
}
