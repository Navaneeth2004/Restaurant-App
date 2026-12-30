import SectionCard from 'components/ui/base/SectionCard';
import { blankCharge, ChargeRow, MAX_CHARGES, parseCharges } from 'features/admin/restaurant/hooks/charges/charges';
import type { SettingsFormState } from 'features/admin/restaurant/hooks/useSettingsForm';

const APPLIES: ReadonlyArray<{ value: ChargeRow['applies']; label: string }> = [{ value: 'all', label: 'All bills' }, { value: 'dine_in', label: 'Dine-in only' }, { value: 'parcel', label: 'Parcel only' }];

/** Packing, service or delivery charges that are added to every matching bill. Only an admin can waive one on a bill. */
export default function BillChargesSection({ s }: { s: Pick<SettingsFormState, 'form' | 'set'> }) {
  const rows = parseCharges(s.form.bill_charges);
  const write = (next: ChargeRow[]): void => s.set('bill_charges', JSON.stringify(next));
  const edit = (i: number, patch: Partial<ChargeRow>): void => write(rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  return (
    <SectionCard title="Bill charges" badge="Billing"
      desc="Packing, service or delivery charges added to every matching bill. They are taxed like the food on that bill. Only an admin can remove one from a single bill, and it is saved in the bill log.">
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-2 sm:grid-cols-[1fr_6.5rem_5.5rem_9rem_auto] gap-1.5 items-center">
            <input aria-label={`Charge ${i + 1} name`} className="input col-span-2 sm:col-span-1" maxLength={30} placeholder="Service charge" value={r.label} onChange={e => edit(i, { label: e.target.value })} />
            <select aria-label={`Charge ${i + 1} type`} className="input" value={r.type} onChange={e => edit(i, { type: e.target.value === 'fixed' ? 'fixed' : 'percent' })}>
              <option value="percent">Percent %</option><option value="fixed">Fixed amount</option>
            </select>
            <input aria-label={`Charge ${i + 1} amount`} className="input" type="number" min="0" step="0.01" placeholder="0" value={r.value} onChange={e => edit(i, { value: e.target.value })} />
            <select aria-label={`Charge ${i + 1} applies to`} className="input" value={r.applies} onChange={e => edit(i, { applies: APPLIES.find(a => a.value === e.target.value)?.value ?? 'all' })}>
              {APPLIES.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
            </select>
            <button type="button" className="btn btn-sm text-xs" aria-label={`Remove charge ${i + 1}`} onClick={() => write(rows.filter((_, idx) => idx !== i))}>✕</button>
          </div>
        ))}
      </div>
      {rows.length < MAX_CHARGES && <button type="button" className="btn btn-sm text-xs mt-2" onClick={() => write([...rows, blankCharge()])}>+ Add a charge</button>}
      {rows.length === 0 && <p className="text-zinc-700 text-[10px] mt-2">No charges: bills show only the food, the discount and the GST.</p>}
    </SectionCard>
  );
}
