import { monthStartStr, toDateInput, todayStr } from 'lib/format/local-time';

const addDaysLocal = (now: Date, n: number): string => toDateInput(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n));

export interface Period { from: string; to: string }
export type PeriodKey = '7' | '30' | 'month';

const PRESETS: ReadonlyArray<{ key: PeriodKey; label: string }> = [{ key: '7', label: 'Last 7 days' }, { key: '30', label: 'Last 30 days' }, { key: 'month', label: 'This month' }];

export const presetPeriod = (key: PeriodKey, now: Date = new Date()): Period => {
  const to = todayStr(now);
  return key === 'month' ? { from: monthStartStr(now), to } : { from: addDaysLocal(now, key === '7' ? -6 : -29), to };
};

export const activeKey = (p: Period): PeriodKey | null => PRESETS.find(x => { const r = presetPeriod(x.key); return r.from === p.from && r.to === p.to; })?.key ?? null;

interface Props { period: Period; onChange: (p: Period) => void }

export default function PeriodBar({ period, onChange }: Props) {
  const today = todayStr();
  const active = activeKey(period);
  const field = 'input !w-auto px-2.5 text-[13px]';
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="flex gap-1.5">
        {PRESETS.map(p => (
          <button key={p.key} type="button" aria-pressed={active === p.key} onClick={() => onChange(presetPeriod(p.key))}
            className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-all ${active === p.key ? 'bg-brand-500 border-brand-600 text-white' : 'border-surface-border text-zinc-400 hover:text-white hover:border-zinc-600'}`}>{p.label}</button>
        ))}
      </div>
      <div className="flex items-end gap-2">
        <div><label className="label" htmlFor="ia-from">From</label><input id="ia-from" type="date" className={field} value={period.from} max={period.to} onChange={e => e.target.value && onChange({ ...period, from: e.target.value })} /></div>
        <div><label className="label" htmlFor="ia-to">To</label><input id="ia-to" type="date" className={field} value={period.to} min={period.from} max={today} onChange={e => e.target.value && onChange({ ...period, to: e.target.value })} /></div>
      </div>
    </div>
  );
}
