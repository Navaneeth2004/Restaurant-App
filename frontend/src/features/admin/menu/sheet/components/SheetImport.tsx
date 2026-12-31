import { useRef } from 'react';
import Icon from 'components/ui/base/Icon';
import Spinner from 'components/ui/feedback/Spinner';
import { downloadBlob } from 'lib/browser/download';
import { useAdminLock } from 'state/admin-lock/useAdminLock';
import { useSheetImport } from '../hooks/useSheetImport';
import { sheetTemplate } from '../sheet-template';
import SheetReportView from './SheetReportView';

/** Add many items at once from Excel or a CSV: download the template, fill it in, choose it, look at what it would do, then add. */
export default function SheetImport() {
  const s = useSheetImport();
  const { requirePin } = useAdminLock();
  const fileRef = useRef<HTMLInputElement>(null);
  const onFile = (file: File | undefined): void => {
    if (fileRef.current) fileRef.current.value = '';
    if (file) requirePin(() => { void s.check(file); }, 'Read menu sheet', 'Enter admin PIN to add menu items from a spreadsheet');
  };
  return (
    <div className="rounded-lg bg-surface-raised border border-surface-border p-4 mt-4">
      <div className="flex items-center gap-2 mb-2"><Icon name="upload" className="w-4 h-4 text-zinc-400" /><span className="text-white text-xs font-semibold">Add items from Excel or CSV</span></div>
      <p className="text-zinc-600 text-xs mb-3">
        Fill in a sheet with a row per item (Category, Name and Price are needed), save it as <span className="text-zinc-400 font-mono">.xlsx</span> or <span className="text-zinc-400 font-mono">.csv</span>
        {' '}and choose it. You see what will be added before anything is saved. Existing items are never changed.
      </p>
      <div className="flex gap-2 flex-wrap">
        <button type="button" className="btn btn-sm" onClick={() => downloadBlob(new Blob([sheetTemplate()], { type: 'text/csv;charset=utf-8' }), 'menu_template.csv')}>Download the template</button>
        <button type="button" className="btn btn-sm" disabled={s.busy} onClick={() => fileRef.current?.click()}>{s.busy && !s.report ? <><Spinner />Reading…</> : 'Choose .xlsx or .csv'}</button>
        <input ref={fileRef} type="file" aria-label="Menu spreadsheet" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" onChange={e => onFile(e.target.files?.[0])} />
      </div>
      {s.report && (
        <div className="mt-4 border-t border-surface-border pt-4">
          <SheetReportView report={s.report} />
          <div className="flex gap-2 mt-3">
            <button type="button" className="btn btn-brand btn-sm" disabled={s.busy || s.report.items_to_add === 0} onClick={() => { void s.add(); }}>{s.busy ? <><Spinner />Adding…</> : `Add ${s.report.items_to_add} items`}</button>
            <button type="button" className="btn btn-sm" disabled={s.busy} onClick={s.cancel}>Cancel</button>
          </div>
        </div>
      )}
      {s.done && <div role="status" className="mt-3 p-3 rounded-lg border text-xs bg-emerald-500/10 border-emerald-500/20 text-emerald-400">{s.done}</div>}
    </div>
  );
}
