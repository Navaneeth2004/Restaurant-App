import { useState } from 'react';
import { formatMoney, round2 } from 'lib/format/money';
import { parseNumber } from 'lib/input/input';
import type { Customer } from 'types/customers/customers';
import NewCustomer from './NewCustomer';
import { useCustomerPick } from './useCustomerPick';

interface Props {
  customer: Customer | null; received: string; total: number; sym: string;
  onCustomer: (c: Customer | null) => void; onReceived: (v: string) => void;
}

const balanceText = (c: Customer, sym: string): string =>
  c.balance > 0 ? `owes ${formatMoney(c.balance, sym)}` : c.balance < 0 ? `advance ${formatMoney(-c.balance, sym)}` : 'no balance';

/** Puts the bill on a customer's account: who owes it and how much is paid now. The rest is added to what they owe. */
export default function AccountPanel({ customer, received, total, sym, onCustomer, onReceived }: Props) {
  const [adding, setAdding] = useState(false);
  const pick = useCustomerPick(c => { onCustomer(c); setAdding(false); });
  const paidNow = parseNumber(received) ?? 0;
  const owed = round2(total - paidNow);

  return (
    <div style={{ marginBottom: 12 }}>
      <div className="bill-label">Customer account</div>
      {customer ? (
        <div className="bill-box" style={{ marginBottom: 10 }}>
          <div><div style={{ fontWeight: 700 }}>{customer.name}</div><div style={{ fontSize: 11, color: '#6b7280' }}>{customer.phone ?? 'No phone'} · {balanceText(customer, sym)}</div></div>
          <button type="button" className="bill-btn" onClick={() => onCustomer(null)}>Change</button>
        </div>
      ) : adding ? (
        <NewCustomer busy={pick.busy} initialName={pick.text} onAdd={pick.add} onCancel={() => setAdding(false)} />
      ) : (
        <div style={{ marginBottom: 10 }}>
          <input aria-label="Find customer" className="bill-field" placeholder="Search by name or phone" value={pick.text} onChange={e => pick.setText(e.target.value)} />
          <ul style={{ maxHeight: 150, overflowY: 'auto', margin: '6px 0' }}>
            {pick.results.map(c => (
              <li key={c.id}><button type="button" className="bill-chip" style={{ width: '100%', justifyContent: 'space-between', marginBottom: 4 }} onClick={() => onCustomer(c)}><span>{c.name}</span><span style={{ fontSize: 11 }}>{balanceText(c, sym)}</span></button></li>
            ))}
            {!pick.loading && pick.results.length === 0 && <li style={{ fontSize: 12, color: '#9ca3af' }}>No customer found.</li>}
          </ul>
          <button type="button" className="bill-btn" onClick={() => setAdding(true)}>Add a new customer</button>
        </div>
      )}
      <div className="bill-label">Paid now</div>
      <input aria-label="Paid now" className="bill-field bill-field-lg" type="number" min="0" step="0.50" placeholder="0" value={received} onChange={e => onReceived(e.target.value)} />
      <div className={`bill-box ${owed > 0.005 ? 'bill-bad' : 'bill-ok'}`} style={{ display: 'block', marginTop: 10, padding: '10px 14px', borderRadius: 10 }}>
        <div className="flex justify-between" style={{ fontSize: 13 }}><span>Goes on {customer ? `${customer.name}'s` : 'the'} account</span><strong>{formatMoney(Math.max(0, owed), sym)}</strong></div>
        {owed < 0 && <div style={{ fontSize: 11, marginTop: 2 }}>More than the bill is paid now. Use Cash or another method instead.</div>}
      </div>
    </div>
  );
}
