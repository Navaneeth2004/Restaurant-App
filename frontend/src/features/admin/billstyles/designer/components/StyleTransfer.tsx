import { useRef } from 'react';
import Icon from 'components/ui/base/Icon';
import Spinner from 'components/ui/feedback/Spinner';
import { useAdminLock } from 'state/admin-lock/useAdminLock';
import { useStyleTransfer } from '../hooks/useStyleTransfer';

/** Move the restaurant's bill styles (with their pictures) to another device, or keep a copy. */
export default function StyleTransfer({ onImported }: { onImported: () => void }) {
  const { busy, doExport, doImport } = useStyleTransfer(onImported);
  const { requirePin } = useAdminLock();
  const fileRef = useRef<HTMLInputElement>(null);

  const onFile = (file: File | undefined): void => {
    if (fileRef.current) fileRef.current.value = '';
    if (file) requirePin(() => { void doImport(file); }, 'Import bill styles', 'Enter admin PIN to import bill styles');
  };

  return (
    <div className="rounded-xl border border-surface-border bg-surface-card p-4 flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="min-w-0 flex-1">
        <h3 className="text-white text-sm font-semibold">Export / Import</h3>
        <p className="text-zinc-500 text-xs mt-0.5">Keep a copy of your designs, or bring them to another restaurant. Importing adds styles; one with a name you already use gets a number.</p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-shrink-0">
        <button type="button" className="btn btn-sm" disabled={busy} onClick={() => requirePin(() => { void doExport(); }, 'Export bill styles', 'Enter admin PIN to download the bill styles')}>
          {busy ? <Spinner /> : <Icon name="download" className="w-3.5 h-3.5" />}Export
        </button>
        <button type="button" className="btn btn-sm" disabled={busy} onClick={() => fileRef.current?.click()}><Icon name="upload" className="w-3.5 h-3.5" />Import</button>
        <input ref={fileRef} type="file" aria-label="Bill styles file" accept=".zip,application/zip,application/x-zip-compressed" className="hidden" onChange={e => onFile(e.target.files?.[0])} />
      </div>
    </div>
  );
}
