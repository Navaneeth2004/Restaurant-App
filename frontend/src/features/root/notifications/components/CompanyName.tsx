import { useEffect, useState } from 'react';
import { companyName, saveCompanyName } from 'api/platform/notifications.api';
import { useToastAction } from 'hooks/async/useToastAction';

/** The name restaurants see as the sender of notices. Empty goes back to "Developer". */
export default function CompanyName() {
  const [saved, setSaved] = useState<string | null>(null);
  const [text, setText] = useState('');
  const { busy, run } = useToastAction();
  useEffect(() => {
    const ctrl = new AbortController();
    companyName(ctrl.signal).then(r => { setSaved(r.name); setText(r.name === 'Developer' ? '' : r.name); }).catch(() => undefined);
    return () => ctrl.abort();
  }, []);
  const save = (): Promise<boolean> => run(async () => { const r = await saveCompanyName(text.trim()); setSaved(r.name); }, { success: 'Saved.', failure: 'Could not save the name' });
  return (
    <div className="flex flex-wrap items-end gap-2 rounded-xl border border-surface-border bg-surface-card p-3">
      <div className="flex-1 min-w-[12rem]">
        <label className="label" htmlFor="company-name">Sender name on notices</label>
        <input id="company-name" className="input w-full" maxLength={60} placeholder="Developer" value={text} onChange={e => setText(e.target.value)} />
      </div>
      <button type="button" className="btn btn-brand btn-sm" disabled={busy || saved === null} onClick={() => void save()}>Save</button>
    </div>
  );
}
