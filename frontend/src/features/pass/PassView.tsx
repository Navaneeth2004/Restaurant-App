import { useMemo } from 'react';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { useNow } from 'hooks/time/useNow';
import type { AlertPrefs } from 'features/kitchen/alerts/alert-prefs';
import { useKitchenOrders } from 'features/kitchen/hooks/useKitchenOrders';
import { useKitchens } from 'features/kitchen/hooks/useKitchens';
import PassCard from './PassCard';
import { passTables } from './pass-tables';

/** The pass watches the kitchens, it does not cook: no chimes, only the live state of every table. */
const SILENT: AlertPrefs = { newOrder: false, additions: false, cancellations: false, moves: false };

/** One screen for whoever sends food out: every table's whole order across all kitchens, so one late dish is seen at once. */
export default function PassView() {
  const { orders, loading, error, reload } = useKitchenOrders(SILENT);
  const kitchens = useKitchens();
  const nowMs = useNow(15_000);
  const tables = useMemo(() => passTables(orders, kitchens), [orders, kitchens]);

  if (loading && orders.length === 0 && !error) return <PageSpinner />;
  return (
    <div className="h-full overflow-y-auto p-4">
      {error ? <div className="mb-4"><ErrorNotice error={error} onRetry={reload} fallback="Could not load the orders" /></div> : null}
      {tables.length === 0 && !error ? (
        <p className="text-center text-zinc-500 text-sm mt-16">Nothing in the kitchens right now.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {tables.map(t => <PassCard key={t.tableId} table={t} nowMs={nowMs} />)}
        </div>
      )}
    </div>
  );
}
