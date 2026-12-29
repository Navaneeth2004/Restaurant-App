import { useQueue } from '../hooks/useQueue';

/** On a table's order panel: items taken offline that the kitchen has NOT got yet, so nobody orders them twice. */
export default function QueuedNotice({ tableId }: { tableId: string }) {
  const mine = useQueue().filter(i => i.kind === 'order' && i.tableId === tableId);
  if (mine.length === 0) return null;
  return (
    <div className="mx-4 my-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-400">
      <p className="font-bold">Saved on this phone, not sent to the kitchen yet</p>
      {mine.map(i => (i.kind === 'order' ? <p key={i.id} className="mt-0.5 break-words">{i.items.map(l => `${l.quantity}× ${l.name}`).join(', ')}{i.status === 'attention' ? ' (needs attention)' : ''}</p> : null))}
    </div>
  );
}
