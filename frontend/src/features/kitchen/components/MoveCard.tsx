import Icon from 'components/ui/base/Icon';
import type { TableMove } from '../hooks/kitchen-state';

export default function MoveCard({ move, onDismiss }: { move: TableMove; onDismiss: (id: string) => void }) {
  const merged = move.mode === 'merge';
  return (
    <div className="rounded-xl border border-sky-500/60 overflow-hidden flex flex-col animate-slide-up shadow-lg shadow-sky-500/10">
      <div className="px-4 py-3 flex items-center justify-between bg-sky-600">
        <div className="flex items-center gap-2.5">
          <span className="font-mono font-bold text-white text-2xl leading-none">{move.from} → {move.to}</span>
          <span className="text-[9px] font-bold uppercase tracking-widest text-sky-100 bg-sky-700/50 px-1.5 py-0.5 rounded">{merged ? 'Tables Merged' : 'Table Moved'}</span>
        </div>
        <button type="button" aria-label="Dismiss" onClick={() => onDismiss(move.id)} className="w-6 h-6 rounded-full bg-sky-700/40 hover:bg-sky-700/70 flex items-center justify-center text-sky-100 transition-colors">
          <Icon name="x" className="w-3 h-3" strokeWidth={2.5} />
        </button>
      </div>
      <div className="px-4 py-3 flex-1 bg-surface-card">
        <p className="text-sm text-zinc-300">
          {merged ? `${move.from} joined ${move.to}.` : `The guests moved from ${move.from} to ${move.to}.`} Serve this order to <span className="font-bold text-white">{move.to}</span>. Nothing else changes.
        </p>
      </div>
    </div>
  );
}
