import { useState } from 'react';
import { useConnection } from '../hooks/useConnection';
import { useOfflineSync } from '../hooks/useOfflineSync';
import { useQueue } from '../hooks/useQueue';
import QueueModal from './QueueModal';

/** One thin bar under the top bar: only shown while offline, while saved orders wait, or when one needs a decision. */
export default function OfflineBar() {
  const online = useConnection();
  const items = useQueue();
  const [open, setOpen] = useState(false);
  useOfflineSync();

  const waiting = items.filter(i => i.status === 'pending').length;
  const attention = items.length - waiting;
  if (online && items.length === 0) return null;

  // only colours that change with the light/dark theme (amber-400, red-400, blue-400), so the text is readable in both
  const tone = !online ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' : attention > 0 ? 'bg-red-500/10 text-red-400 border-red-500/30' : 'bg-blue-500/10 text-blue-400 border-blue-500/30';
  const text = !online
    ? 'No internet. Screens show the last saved information. Orders you send are saved on this phone and go out when the connection is back. Bills, payments and cancels need the internet.'
    : attention > 0 ? `${attention} saved ${attention === 1 ? 'order needs' : 'orders need'} your attention.` : `Sending ${waiting} saved ${waiting === 1 ? 'order' : 'orders'}…`;

  return (
    <>
      <div role="status" className={`flex items-center gap-2 px-3 py-2 border-b text-xs font-medium leading-snug ${tone}`}>
        <span className="flex-1 min-w-0">{text}{!online && waiting > 0 ? ` ${waiting} waiting to send.` : ''}</span>
        {items.length > 0 && (
          <button type="button" onClick={() => setOpen(true)} className="flex-shrink-0 font-bold underline underline-offset-2">
            {attention > 0 ? 'Review' : 'View'}
          </button>
        )}
      </div>
      {open && <QueueModal items={items} onClose={() => setOpen(false)} />}
    </>
  );
}
