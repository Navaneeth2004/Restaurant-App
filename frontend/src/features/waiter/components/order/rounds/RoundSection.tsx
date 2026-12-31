import { ReactNode } from 'react';
import { formatMoney } from 'lib/format/money';

interface Props {
  label: string; dot: string; labelClass: string; total: number; sym: string;
  onCancelRound?: () => void; onServed?: () => void; children: ReactNode; divider?: boolean;
  /** Lines held back from the kitchen, and the action that releases them. */
  heldCount?: number; onFire?: () => void;
}

export default function RoundSection({ label, dot, labelClass, total, sym, onCancelRound, onServed, children, divider = true, heldCount = 0, onFire }: Props) {
  return (
    <div className="px-3 pt-3 pb-2">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${dot}`} />
          <span className={`text-[10px] font-bold uppercase tracking-widest ${labelClass}`}>{label}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-zinc-500">{formatMoney(total, sym)}</span>
          {heldCount > 0 && onFire && (
            <button type="button" onClick={onFire}
              className="text-[10px] font-semibold text-amber-300 hover:text-amber-200 px-1.5 py-0.5 rounded border border-amber-500/40 hover:border-amber-400 transition-colors">Fire {heldCount} held</button>
          )}
          {onServed && (
            <button type="button" onClick={onServed}
              className="text-[10px] font-semibold text-emerald-400 hover:text-emerald-300 px-1.5 py-0.5 rounded border border-emerald-500/30 hover:border-emerald-500/50 transition-colors">Served</button>
          )}
          {onCancelRound && (
            <button type="button" onClick={onCancelRound}
              className="text-[10px] font-semibold text-red-400/70 hover:text-red-400 px-1.5 py-0.5 rounded border border-red-500/20 hover:border-red-500/40 transition-colors">Cancel round</button>
          )}
        </div>
      </div>
      {children}
      {divider && <div className="border-t border-surface-border mt-2" />}
    </div>
  );
}
