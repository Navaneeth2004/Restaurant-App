import { useState } from 'react';
import ConfirmDialog from 'components/ui/base/ConfirmDialog';
import Modal from 'components/ui/base/Modal';
import { patchItem, removeItem, type QueueItem } from 'lib/offline/queue';
import { flushQueue } from '../flush';

interface Props { items: ReadonlyArray<QueueItem>; onClose: () => void }

const summary = (i: QueueItem): string => (i.kind === 'order' ? i.items.map(l => `${l.quantity}× ${l.name}`).join(', ') : 'Mark the round as served');

/** Everything saved on this phone. Entries the server refused wait here for a decision. */
export default function QueueModal({ items, onClose }: Props) {
  const [discard, setDiscard] = useState<QueueItem | null>(null);

  const sendAnyway = async (i: QueueItem): Promise<void> => {
    await patchItem(i.id, i.kind === 'order' ? { status: 'pending', reason: undefined, attempts: 0, force: true } : { status: 'pending', reason: undefined, attempts: 0 });
    void flushQueue();
  };

  return (
    <Modal title="Saved on this phone" onClose={onClose} className="max-w-md" showClose>
      {items.length === 0 ? <p className="text-xs text-zinc-400">Nothing is waiting.</p> : (
        <ul className="space-y-2 max-h-[60vh] overflow-y-auto">
          {items.map(i => (
            <li key={i.id} className="rounded-lg border border-surface-border p-3 text-xs">
              <p className="font-semibold text-white">{i.tableLabel} <span className="font-normal text-zinc-500">· {new Date(i.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></p>
              <p className="text-zinc-300 mt-0.5 break-words">{summary(i)}</p>
              {i.status === 'pending' ? <p className="text-zinc-500 mt-1">Waiting for the connection.</p> : (
                <>
                  <p className="text-red-300 mt-1">{i.reason}</p>
                  <div className="flex gap-2 mt-2">
                    <button type="button" className="btn btn-brand" onClick={() => { void sendAnyway(i); }}>Send anyway</button>
                    <button type="button" className="btn btn-ghost" onClick={() => setDiscard(i)}>Discard</button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {discard && (
        <ConfirmDialog title="Discard this?" danger confirmLabel="Discard" z={70}
          message={`${discard.tableLabel}: ${summary(discard)}. It was never sent to the kitchen and will be lost.`}
          onCancel={() => setDiscard(null)} onConfirm={() => { void removeItem(discard.id); setDiscard(null); }} />
      )}
    </Modal>
  );
}
