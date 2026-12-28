import type { Order } from 'types/restaurant/orders';

const num = (id: string): number => Number(id.slice(1)) || 0;

/** Paid parcels the kitchen is still making, by parcel number. Display only: the floor's own figures do not count them. */
export default function HeldParcels({ orders }: { orders: ReadonlyArray<Order> }) {
  if (orders.length === 0) return null;
  const ids = [...new Set(orders.map(o => o.table_id))].sort((a, b) => num(a) - num(b));
  return (
    <div role="status" className="flex flex-wrap items-center gap-2 px-4 py-2 text-xs border-b border-surface-border">
      <span className="font-semibold text-white">Parcels in kitchen: {ids.length}</span>
      {ids.map(id => <span key={id} className="font-mono font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">{id}</span>)}
      <span className="text-zinc-500">paid, waiting to be handed over</span>
    </div>
  );
}
