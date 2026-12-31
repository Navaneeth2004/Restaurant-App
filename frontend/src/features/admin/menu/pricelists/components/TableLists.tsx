import type { PriceList } from 'types/restaurant/pricelists';
import type { Table } from 'types/restaurant/tables';

interface Props {
  lists: ReadonlyArray<PriceList>; tables: ReadonlyArray<Table>; parcel: number | null; busy: boolean;
  onTable: (tableId: string, listId: number | null) => void; onParcel: (listId: number | null) => void;
}

const idOf = (text: string): number | null => (text === '' ? null : Number(text));

function ListSelect({ label, value, lists, busy, onChange }: { label: string; value: number | null; lists: ReadonlyArray<PriceList>; busy: boolean; onChange: (id: number | null) => void }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2">
      <label className="text-sm text-white" htmlFor={`pl-${label}`}>{label}</label>
      <select id={`pl-${label}`} className="input w-44" value={value ?? ''} disabled={busy} onChange={e => onChange(idOf(e.target.value))}>
        <option value="">Normal prices</option>
        {lists.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
      </select>
    </li>
  );
}

/** Which price list each table uses, and which one parcel (and delivery) orders use. */
export default function TableLists({ lists, tables, parcel, busy, onTable, onParcel }: Props) {
  return (
    <ul className="divide-y divide-surface-border/50 rounded-lg border border-surface-border/60 px-3 max-h-[50vh] overflow-y-auto">
      <ListSelect label="Parcel and delivery orders" value={parcel} lists={lists} busy={busy} onChange={onParcel} />
      {tables.filter(t => !t.is_parcel).map(t => <ListSelect key={t.id} label={t.label} value={t.price_list_id ?? null} lists={lists} busy={busy} onChange={id => onTable(t.id, id)} />)}
    </ul>
  );
}
