import { ACCOUNT_METHOD, SPLIT_METHODS } from 'config/payment';
import { formatMoney } from 'lib/format/money';
import type { Customer } from 'types/customers/customers';
import { guestSubtotal, type Shares, type SplitItem } from 'features/billing/split/split-input';
import SplitAccount from './SplitAccount';

interface Props {
  items: ReadonlyArray<SplitItem>; guests: number; shares: Shares; methods: ReadonlyArray<string>; sym: string;
  customers: ReadonlyArray<Customer | null>; onMethod: (guest: number, method: string) => void; onCustomer: (guest: number, c: Customer | null) => void;
}

/** Each guest's bill so far (items before tax and discount) and how they will pay. A guest may put their bill on a customer's account. */
export default function SplitGuests({ items, guests, shares, methods, sym, customers, onMethod, onCustomer }: Props) {
  return (
    <ul className="space-y-2">
      {Array.from({ length: guests }, (_, g) => (
        <li key={g} className="rounded-lg border border-surface-border/60 px-3 py-2">
          <div className="flex items-center justify-between gap-3">
            <div><p className="text-sm text-white">Guest {g + 1}</p><p className="text-[11px] text-zinc-500">Items {formatMoney(guestSubtotal(items, shares, g), sym)}, before tax</p></div>
            <select aria-label={`How guest ${g + 1} pays`} className="input w-32" value={methods[g] ?? 'cash'} onChange={e => onMethod(g, e.target.value)}>
              {[...SPLIT_METHODS, ACCOUNT_METHOD].map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
            </select>
          </div>
          {methods[g] === ACCOUNT_METHOD.key && <SplitAccount customer={customers[g] ?? null} sym={sym} onPick={c => onCustomer(g, c)} />}
        </li>
      ))}
    </ul>
  );
}
