import type { CancelledInvoice } from 'types/office/export';

/** The invoice numbers that were deleted in the period, so the gaps in the series are explained (from the permanent deleted-bills log). */
export default function CancelledInvoices({ rows }: { rows: CancelledInvoice[] }) {
  if (rows.length === 0) return null;
  return (
    <div className="rounded-xl border border-surface-border bg-surface-card p-4">
      <p className="text-sm font-semibold text-white">Cancelled invoices ({rows.length})</p>
      <p className="text-xs text-zinc-500 mt-0.5 mb-3">Deleted bills are counted as cancelled in the document summary. Keep this list for your accountant.</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-left text-xs">
          <thead><tr className="text-zinc-500"><th className="py-1 pr-3 font-medium">Invoice</th><th className="py-1 pr-3 font-medium">Sold on</th><th className="py-1 pr-3 font-medium">Deleted on</th><th className="py-1 pr-3 font-medium">By</th><th className="py-1 font-medium">Reason</th></tr></thead>
          <tbody className="divide-y divide-surface-border/50 text-zinc-300">
            {rows.map(r => <tr key={r.invoice_no}><td className="py-1.5 pr-3 font-mono">{r.invoice_no}</td><td className="py-1.5 pr-3">{r.sold_on}</td><td className="py-1.5 pr-3">{r.deleted_on}</td><td className="py-1.5 pr-3">{r.deleted_by || '—'}</td><td className="py-1.5">{r.reason || '—'}</td></tr>)}
          </tbody>
        </table>
      </div>
    </div>
  );
}
