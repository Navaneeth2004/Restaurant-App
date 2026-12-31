import { mainKitchenId } from 'features/kitchen/hooks/kitchen-filter';
import { qtyLead } from 'lib/orders/items/item-text';
import type { Kitchen } from 'types/restaurant/kitchens';
import type { Order } from 'types/restaurant/orders';

export type LineStatus = 'held' | 'cooking' | 'ready';
/** `all-ready`: everything for the table is up, send it out. `almost`: only one dish is still cooking, chase it. */
export type TableState = 'all-ready' | 'almost' | 'cooking' | 'held';

export interface PassLine { key: string; label: string; kitchen: string; status: LineStatus }
export interface PassTable { tableId: string; since: string; lines: PassLine[]; cooking: number; ready: number; held: number; state: TableState }

const statusOf = (held: number | undefined, readyAt: string | null | undefined): LineStatus => (held === 1 ? 'held' : readyAt ? 'ready' : 'cooking');

const stateOf = (cooking: number, ready: number, held: number): TableState => {
  if (cooking === 0 && ready > 0) return 'all-ready';
  if (cooking === 1 && ready > 0) return 'almost';
  if (cooking === 0 && held > 0) return 'held';
  return 'cooking';
};

const RANK: Record<TableState, number> = { 'all-ready': 0, almost: 1, cooking: 2, held: 3 };

/**
 * One card per table across every kitchen: each item with the kitchen making it and whether it is cooking, ready or held.
 * Tables to act on come first (all ready, then one dish short); the rest wait by how long the guests have waited.
 */
export function passTables(orders: ReadonlyArray<Order>, kitchens: ReadonlyArray<Kitchen>): PassTable[] {
  const mainId = mainKitchenId(kitchens);
  const nameOf = (id: number | null | undefined): string => kitchens.find(k => k.id === (id ?? mainId))?.name ?? 'Kitchen';
  const byTable = new Map<string, Order[]>();
  orders.filter(o => o.status === 'active').forEach(o => byTable.set(o.table_id, [...(byTable.get(o.table_id) ?? []), o]));

  const tables = [...byTable].map(([tableId, rounds]): PassTable => {
    const lines = rounds.flatMap(o => o.items.map((it, idx): PassLine => ({
      key: `${o.id}-${it.id ?? idx}`, label: `${qtyLead(it)} ${it.name}`, kitchen: nameOf(it.kitchen_id), status: statusOf(it.held, it.ready_at),
    })));
    const count = (s: LineStatus): number => lines.filter(l => l.status === s).length;
    const cooking = count('cooking'), ready = count('ready'), held = count('held');
    return { tableId, since: rounds.map(o => o.created_at).sort()[0], lines, cooking, ready, held, state: stateOf(cooking, ready, held) };
  });
  return tables.sort((a, b) => RANK[a.state] - RANK[b.state] || a.since.localeCompare(b.since));
}
