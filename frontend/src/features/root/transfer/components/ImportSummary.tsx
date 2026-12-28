import type { ImportResult } from 'types/office/transfer';
import { KV } from '../../ui/Layout';
import CountList from './CountList';

/** What an import did. Generated admin PINs are shown here once. */
export default function ImportSummary({ result: r }: { result: ImportResult }) {
  const rows = [
    { label: 'Subscriptions', add: r.subscriptions.added, skip: r.subscriptions.skipped },
    { label: 'Screen switches', add: r.switches.added, skip: r.switches.skipped },
    { label: 'Bill styles', add: r.bill_styles.added, skip: r.bill_styles.skipped },
    { label: 'Bill style rules', add: r.bill_style_rules.added, skip: r.bill_style_rules.skipped },
    { label: 'Bill style pictures', add: r.bill_assets.added, skip: r.bill_assets.skipped },
    { label: 'Owners', add: r.owners.added, skip: r.owners.skipped },
    { label: 'Restaurants', add: r.restaurants.added, skip: r.restaurants.skipped },
    { label: 'Tickets', add: r.tickets.added, skip: r.tickets.skipped },
    { label: 'Audit entries', add: r.audit.added, skip: r.audit.skipped },
  ];
  return (
    <div className="mt-5 space-y-3" role="status">
      <p className="text-white text-sm font-semibold">Import finished</p>
      <CountList rows={rows} addLabel="added" skipLabel="kept" />
      {r.restaurants.data_restored > 0 && <p className="text-zinc-400 text-xs">{r.restaurants.data_restored} restaurant{r.restaurants.data_restored === 1 ? '' : 's'} came back with their data.</p>}
      {r.new_admin_pins.length > 0 && (
        <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-3">
          <p className="text-amber-400 text-xs font-semibold mb-1.5">These restaurants came without data and got a new database. Save their admin PINs now — shown once.</p>
          <KV rows={r.new_admin_pins.map(p => [p.restaurant, p.admin_pin] as const)} />
        </div>
      )}
      {r.errors.length > 0 && (
        <ul className="rounded-lg border border-red-500/25 bg-red-500/10 p-3 text-red-400 text-xs space-y-1">{r.errors.map(e => <li key={e}>{e}</li>)}</ul>
      )}
    </div>
  );
}
