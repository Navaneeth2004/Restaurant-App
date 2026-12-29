import { useState } from 'react';
import ConfirmDialog from 'components/ui/base/ConfirmDialog';
import Modal from 'components/ui/base/Modal';
import { isParcelTable } from 'lib/input/ids';
import type { Table } from 'types/restaurant/tables';

interface Props { from: Table; tables: ReadonlyArray<Table>; busy: boolean; onMove: (from: Table, to: Table) => void; onClose: () => void }

export default function MoveTableModal({ from, tables, busy, onMove, onClose }: Props) {
  const [target, setTarget] = useState<Table | null>(null);
  const options = tables.filter(t => t.id !== from.id && !isParcelTable(t));
  const merge = target !== null && target.status !== 'empty';

  return (
    <Modal title="Move table" onClose={onClose} showClose>
      <h3 className="font-bold text-white text-base mb-1">Move {from.label}</h3>
      <p className="text-zinc-500 text-xs mb-4">Pick a free table to move the guests there, or a table in use to merge both into one bill.</p>
      {options.length === 0 && <p className="text-xs text-zinc-500 py-4 text-center">There is no other table.</p>}
      <div className="grid grid-cols-2 gap-2">
        {options.map(t => (
          <button key={t.id} type="button" onClick={() => setTarget(t)} disabled={busy}
            className="rounded-xl border border-surface-border bg-surface-raised hover:border-brand-500/50 px-3 py-2.5 text-left transition-colors disabled:opacity-40">
            <span className="block font-semibold text-sm text-white truncate">{t.label}</span>
            <span className={`block text-[10px] font-bold uppercase tracking-wide ${t.status === 'empty' ? 'text-emerald-400' : 'text-amber-400'}`}>{t.status === 'empty' ? 'Free · move here' : 'In use · merge'}</span>
          </button>
        ))}
      </div>
      {target && (
        <ConfirmDialog busy={busy} title={merge ? 'Merge Tables' : 'Move Table'} confirmLabel={merge ? 'Merge' : 'Move'}
          message={merge
            ? `${from.label} joins ${target.label}: one bill for both, and ${from.label} becomes free. The kitchen is told.`
            : `The running order moves from ${from.label} to ${target.label}, and ${from.label} becomes free. The kitchen is told.`}
          onConfirm={() => onMove(from, target)} onCancel={() => setTarget(null)} />
      )}
    </Modal>
  );
}
