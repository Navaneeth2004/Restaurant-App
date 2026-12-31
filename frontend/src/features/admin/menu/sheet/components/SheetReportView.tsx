import type { SheetReport } from 'types/office/export';

/** What a spreadsheet would do: how many items and categories it adds, and each row that cannot be added, with the reason. */
export default function SheetReportView({ report: r }: { report: SheetReport }) {
  return (
    <div className="space-y-3 text-xs">
      <p className="text-white font-semibold">
        {r.items_to_add} {r.items_to_add === 1 ? 'item' : 'items'} will be added
        {r.new_categories.length > 0 && <span className="font-normal text-zinc-400"> · new {r.new_categories.length === 1 ? 'category' : 'categories'}: {r.new_categories.join(', ')}</span>}
      </p>
      {r.skipped_count > 0 && (
        <div>
          <p className="text-amber-400 font-semibold mb-1">{r.skipped_count} {r.skipped_count === 1 ? 'row' : 'rows'} will be skipped</p>
          <ul className="max-h-40 overflow-y-auto rounded-lg border border-surface-border divide-y divide-surface-border/50">
            {r.skipped.map(s => <li key={`${s.row}-${s.name}`} className="px-3 py-1.5 text-zinc-300"><span className="text-zinc-500">Row {s.row}</span> · {s.name} — {s.reason}</li>)}
          </ul>
          {r.skipped_count > r.skipped.length && <p className="text-zinc-500 mt-1">…and {r.skipped_count - r.skipped.length} more.</p>}
        </div>
      )}
      {r.warnings_count > 0 && (
        <div>
          <p className="text-zinc-400 font-semibold mb-1">Worth a look</p>
          <ul className="max-h-28 overflow-y-auto space-y-0.5 text-zinc-500">
            {r.warnings.map(w => <li key={`${w.row}-${w.text}`}>Row {w.row} · {w.name}: {w.text}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}
