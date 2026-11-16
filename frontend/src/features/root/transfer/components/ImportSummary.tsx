import type { ImportResult } from 'types/office/transfer';
import { KV } from '../../ui/Layout';

const line = (c: { added: number; skipped: number }): string => `${c.added} added · ${c.skipped} already there`;

/** What an import did. Generated admin PINs are shown here once. */
export default function ImportSummary({ result: r }: { result: ImportResult }) {
  return (
    <div className="mt-4 space-y-3" role="status">
      <KV rows={[
        ['Subscriptions', line(r.subscriptions)], ['Screen switches', line(r.switches)], ['Owners', line(r.owners)],
        ['Restaurants', line(r.restaurants)], ['Restaurants with their data', r.restaurants.data_restored],
        ['Tickets', line(r.tickets)], ['Audit entries', line(r.audit)],
      ]} />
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
