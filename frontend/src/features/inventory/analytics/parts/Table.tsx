import { ReactNode } from 'react';

export interface Col<T> { head: string; cell: (r: T) => ReactNode; right?: boolean }

interface Props<T> { rows: ReadonlyArray<T>; cols: ReadonlyArray<Col<T>>; rowKey: (r: T) => string; onRow?: (r: T) => void }

/** A compact table that scrolls sideways on a phone instead of squeezing. */
export default function Table<T>({ rows, cols, rowKey, onRow }: Props<T>) {
  return (
    <div className="overflow-x-auto -mx-1">
      <table className="w-full text-xs min-w-[28rem]">
        <thead><tr>{cols.map(c => <th key={c.head} className={`px-1 pb-2 font-bold uppercase tracking-wider text-[10px] text-zinc-600 ${c.right ? 'text-right' : 'text-left'}`}>{c.head}</th>)}</tr></thead>
        <tbody>
          {rows.map(r => (
            <tr key={rowKey(r)} className={`border-t border-surface-border ${onRow ? 'cursor-pointer hover:bg-surface-raised' : ''}`} onClick={onRow ? () => onRow(r) : undefined}>
              {cols.map(c => <td key={c.head} className={`px-1 py-2 text-zinc-300 ${c.right ? 'text-right font-mono' : ''}`}>{c.cell(r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
