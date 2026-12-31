import { useState } from 'react';
import EmptyState from 'components/ui/feedback/EmptyState';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { formatMoney } from 'lib/format/money';
import { useSettings } from 'state/settings/useSettings';
import type { Customer } from 'types/customers/customers';
import { useCustomerList } from '../hooks/useCustomerList';
import LedgerModal from './LedgerModal';
import NewCustomerForm from './NewCustomerForm';
import ReceiveModal from './ReceiveModal';

const HEAD = 'px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-zinc-500 whitespace-nowrap';
const CELL = 'px-3 py-2.5 text-xs text-zinc-300 whitespace-nowrap';

/** Customer accounts (khata): who owes what, advances held for customers, money received and each account's history. */
export default function CustomersTab() {
  const sym = useSettings().currency_symbol || '₹';
  const c = useCustomerList();
  const [receiving, setReceiving] = useState<Customer | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const balance = (v: number): string => (v > 0 ? `Owes ${formatMoney(v, sym)}` : v < 0 ? `Advance ${formatMoney(-v, sym)}` : '—');
  return (
    <div>
      <div className="mb-4">
        <h3 className="font-bold text-white text-sm">Customers</h3>
        <p className="text-zinc-500 text-xs mt-0.5 leading-relaxed max-w-2xl">A regular can eat now and pay later: the waiter puts the bill "On account" with an admin or supervisor PIN. Money they hand over lowers the balance; more than they owe is kept as an advance.</p>
      </div>
      <NewCustomerForm busy={c.busy} onAdd={c.add} />
      <input aria-label="Search customers" className="input mb-3 w-full max-w-sm" placeholder="Search by name or phone" value={c.text} onChange={e => c.setText(e.target.value)} />
      <ErrorNotice error={c.error} onRetry={c.reload} fallback="Could not load the customers" />
      {!c.rows ? (c.loading && <PageSpinner />) : c.rows.length === 0 ? <EmptyState title="No customers yet" hint="Add a customer above, or while taking a payment on account." /> : (
        <div className="rounded-xl border border-surface-border bg-surface-card overflow-x-auto">
          <table className="w-full text-left">
            <thead><tr className="border-b border-surface-border"><th className={HEAD}>Customer</th><th className={HEAD}>Phone</th><th className={HEAD}>Balance</th><th className={HEAD}>Limit</th><th className={HEAD} /></tr></thead>
            <tbody>
              {c.rows.map(r => (
                <tr key={r.id} className="border-b border-surface-border/50">
                  <td className={CELL}>{r.name}</td>
                  <td className={CELL}>{r.phone ?? '—'}</td>
                  <td className={`${CELL} font-mono ${r.balance > 0 ? 'text-red-300' : r.balance < 0 ? 'text-emerald-300' : ''}`}>{balance(r.balance)}</td>
                  <td className={CELL}>{r.credit_limit === null ? 'None' : formatMoney(r.credit_limit, sym)}</td>
                  <td className={`${CELL} text-right`}>
                    <button type="button" className="btn text-xs mr-2" onClick={() => setReceiving(r)}>Receive money</button>
                    <button type="button" className="btn text-xs" onClick={() => setViewing(r.id)}>History</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {receiving && <ReceiveModal customer={receiving} sym={sym} onClose={() => setReceiving(null)} onDone={() => { setReceiving(null); c.reload(); }} />}
      {viewing !== null && <LedgerModal customerId={viewing} sym={sym} onClose={() => setViewing(null)} />}
    </div>
  );
}
