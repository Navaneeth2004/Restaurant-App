import { useCallback } from 'react';
import { customerLedger } from 'api/customers/customers.api';
import Modal from 'components/ui/base/Modal';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { useAsync } from 'hooks/async/useAsync';
import { formatDateTime } from 'lib/format/local-time';
import { formatMoney } from 'lib/format/money';

interface Props { customerId: number; sym: string; onClose: () => void }

/** Everything on one customer's account, newest first: bills put on account (+) and money received (-). */
export default function LedgerModal({ customerId, sym, onClose }: Props) {
  const l = useAsync(useCallback((signal: AbortSignal) => customerLedger(customerId, signal), [customerId]));
  return (
    <Modal title="Account history" onClose={onClose} sheet showClose className="max-w-lg">
      <h3 className="font-bold text-white text-base">{l.data?.customer.name ?? 'Account history'}</h3>
      <ErrorNotice error={l.error} onRetry={l.reload} fallback="Could not load this account" />
      {!l.data ? (l.loading && <PageSpinner />) : l.data.entries.length === 0 ? <p className="text-zinc-500 text-xs mt-3">Nothing on this account yet.</p> : (
        <ul className="divide-y divide-surface-border/50 mt-3">
          {l.data.entries.map(e => (
            <li key={e.id} className="py-2.5 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm text-white">{e.kind === 'sale' ? `Bill${e.invoice_no ? ` #${e.invoice_no}` : ''} put on account` : `Received${e.method ? ` by ${e.method}` : ''}`}</p>
                <p className="text-[11px] text-zinc-500">{formatDateTime(e.at)}{e.approved_by ? ` · approved by ${e.approved_by}` : ''}{e.note ? ` · ${e.note}` : ''}</p>
              </div>
              <span className={`font-mono text-sm flex-shrink-0 ${e.amount > 0 ? 'text-red-300' : 'text-emerald-300'}`}>{e.amount > 0 ? '+' : '-'}{formatMoney(Math.abs(e.amount), sym)}</span>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
