import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import SectionCard from 'components/ui/base/SectionCard';
import { useInvoiceStart } from './useInvoiceStart';

/** Invoice numbering: the number the next bill gets. Moving over from another system? Continue from its last number. */
export default function InvoiceSection() {
  const inv = useInvoiceStart();
  return (
    <SectionCard title="Invoice numbers" badge="GST"
      desc="Every bill gets the next number in one series (INV-000001, INV-000002 ...). If you used another system before, continue from its last number so the numbers never repeat. A number can only be moved up, never back.">
      <ErrorNotice error={inv.error} onRetry={inv.reload} fallback="Could not load the invoice numbers" />
      {inv.numbers && (
        <div className="flex flex-wrap items-end gap-3">
          <p className="text-sm text-zinc-300">
            {inv.numbers.last === 0 ? 'No invoice has been issued yet.' : `The last invoice issued is ${inv.numbers.last}.`} The next bill gets <span className="font-mono text-white">{inv.numbers.next}</span>.
          </p>
          <div>
            <label className="label" htmlFor="inv-next">Next invoice number</label>
            <input id="inv-next" className="input w-40 font-mono" inputMode="numeric" value={inv.text} onChange={e => inv.setText(e.target.value.replace(/\D/g, '').slice(0, 8))} />
          </div>
          <button type="button" className="btn btn-brand text-sm" disabled={!inv.ready || inv.busy} onClick={() => void inv.save()}>Set number</button>
        </div>
      )}
    </SectionCard>
  );
}
