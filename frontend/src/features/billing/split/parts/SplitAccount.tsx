import { useCustomerPick } from 'features/billing/account/useCustomerPick';
import { formatMoney } from 'lib/format/money';
import type { Customer } from 'types/customers/customers';

interface Props { customer: Customer | null; sym: string; onPick: (c: Customer | null) => void }

/** Who owes this guest's bill: search the customer accounts by name or phone. */
export default function SplitAccount({ customer, sym, onPick }: Props) {
  const pick = useCustomerPick(c => onPick(c));
  if (customer) {
    return (
      <div className="flex items-center justify-between gap-2 mt-2 text-xs">
        <span className="text-zinc-300">On <strong className="text-white">{customer.name}</strong>'s account{customer.balance > 0 ? ` (owes ${formatMoney(customer.balance, sym)})` : ''}</span>
        <button type="button" className="text-brand-400 hover:underline" onClick={() => onPick(null)}>Change</button>
      </div>
    );
  }
  return (
    <div className="mt-2">
      <input aria-label="Find customer" className="input" placeholder="Search customer by name or phone" value={pick.text} onChange={e => pick.setText(e.target.value)} />
      <ul className="max-h-32 overflow-y-auto mt-1.5 space-y-1">
        {pick.results.map(c => (
          <li key={c.id}><button type="button" className="w-full text-left text-xs px-2.5 py-1.5 rounded-lg bg-surface-raised border border-surface-border text-zinc-200 hover:border-brand-500/50" onClick={() => onPick(c)}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</button></li>
        ))}
        {!pick.loading && pick.results.length === 0 && <li className="text-[11px] text-zinc-500">No customer found. Add them in Reports → Customers first.</li>}
      </ul>
    </div>
  );
}
