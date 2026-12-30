import { useCallback, useState } from 'react';
import { restaurantCopies } from 'api/platform/root.api';
import Modal from 'components/ui/base/Modal';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import { useAsync } from 'hooks/async/useAsync';
import { formatDateTime } from 'lib/format/local-time';

interface Props { id: string; name: string; busy: boolean; onCancel: () => void; onRestore: (copy: string) => void }

/** Pick one of the server's copies of this restaurant. Everything entered since that copy is lost; invoice numbers are never reused. */
export default function RestoreFromCopy({ id, name, busy, onCancel, onRestore }: Props) {
  const load = useCallback((s: AbortSignal) => restaurantCopies(id, s), [id]);
  const { data, error, reload } = useAsync(load);
  const [copy, setCopy] = useState('');
  return (
    <Modal title="Restore from a server copy" onClose={onCancel} z={60}>
      <p className="text-red-400 text-xs mb-3">This replaces ALL data of “{name}” with the copy you pick and signs everyone out. Bills entered since then are gone; their invoice numbers stay used. Photos are not touched.</p>
      <ErrorNotice error={error} onRetry={reload} fallback="Could not load the copies" />
      {data && data.length === 0 && <p className="text-zinc-500 text-xs">No server copy holds this restaurant yet.</p>}
      <ul className="space-y-1 max-h-56 overflow-y-auto">
        {(data ?? []).map(c => (
          <li key={c.name}><label className="flex items-center gap-2 text-xs text-zinc-200 px-2 py-1.5 rounded-lg hover:bg-surface-raised cursor-pointer">
            <input type="radio" name="copy" checked={copy === c.name} onChange={() => setCopy(c.name)} />{formatDateTime(c.at)}
          </label></li>
        ))}
      </ul>
      <div className="flex gap-2 mt-4">
        <button type="button" className="btn flex-1" onClick={onCancel}>Cancel</button>
        <button type="button" className="btn btn-danger flex-1" disabled={!copy || busy} onClick={() => onRestore(copy)}>Restore</button>
      </div>
    </Modal>
  );
}
