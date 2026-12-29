import { useState } from 'react';
import { ExportType, inventoryFile, Period } from 'api/restaurant/inventory-analytics.api';
import { errorMessage } from 'api/errors';
import Icon from 'components/ui/base/Icon';
import { downloadBlob } from 'lib/browser/download';
import { useAdminLock } from 'state/admin-lock/useAdminLock';
import { useToast } from 'state/toast/useToast';
import Panel from './parts/Panel';

const FILES: ReadonlyArray<{ type: ExportType; label: string; hint: string }> = [
  { type: 'stock', label: 'Stock list', hint: 'what is in stock now, with value' },
  { type: 'ledger', label: 'Ledger', hint: 'every change in the period' },
  { type: 'wastage', label: 'Wastage', hint: 'everything wasted in the period' },
];

/** Files for the accountant. They contain costs, so the admin PIN is asked first when the lock is on. */
export default function Downloads({ period }: { period: Period }) {
  const { config, requirePin } = useAdminLock();
  const toast = useToast();
  const [busy, setBusy] = useState<ExportType | null>(null);
  const save = async (type: ExportType): Promise<void> => {
    setBusy(type);
    try {
      downloadBlob(await inventoryFile(type, period, 'csv'), `inventory_${type}_${period.from}_to_${period.to}.csv`);
      toast('File downloaded', 'success');
    } catch (e) { toast(errorMessage(e, 'Could not create the file'), 'error'); } finally { setBusy(null); }
  };
  return (
    <Panel title="Download" sub="CSV files that open in Excel">
      <div className="flex flex-wrap gap-2">
        {FILES.map(f => (
          <button key={f.type} type="button" className="btn btn-sm" disabled={busy !== null} title={f.hint}
            onClick={() => requirePin(() => { void save(f.type); }, 'Download inventory file', 'Enter admin PIN to export inventory data')}>
            <Icon name="download" className="w-3.5 h-3.5" />{f.label}
          </button>
        ))}
      </div>
      {config.enabled && <p className="text-zinc-600 text-[10px] mt-3 flex items-center gap-1"><Icon name="lock" className="w-3 h-3" />PIN required to download</p>}
    </Panel>
  );
}
