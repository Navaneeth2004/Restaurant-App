import Icon from 'components/ui/base/Icon';
import { downloadBlob } from 'lib/browser/download';
import { useAdminLock } from 'state/admin-lock/useAdminLock';
import { useToast } from 'state/toast/useToast';
import type { AdvancedReport } from 'types/office/reports';
import { advancedDailyCsv, advancedItemsCsv } from '../hooks/advanced-csv';

const FILES = [
  { name: 'Analytics_daily', label: 'Daily figures (CSV)', build: advancedDailyCsv },
  { name: 'Analytics_items', label: 'All items (CSV)', build: advancedItemsCsv },
] as const;

/** CSV files built from the figures on screen. Asks for the admin PIN first when the admin lock is on. */
export default function AdvancedDownloads({ report, sym }: { report: AdvancedReport; sym: string }) {
  const { requirePin } = useAdminLock();
  const toast = useToast();
  const save = (f: typeof FILES[number]): void => requirePin(() => {
    downloadBlob(new Blob([f.build(report, sym)], { type: 'text/csv;charset=utf-8' }), `${f.name}_${report.period.from}_to_${report.period.to}.csv`);
    toast('File downloaded', 'success');
  }, 'Download analytics', 'Enter admin PIN to export sales data');
  return (
    <div className="flex items-center gap-2 flex-wrap">
      {FILES.map(f => <button key={f.name} type="button" className="btn btn-sm" onClick={() => save(f)}><Icon name="download" className="w-3.5 h-3.5" />{f.label}</button>)}
    </div>
  );
}
