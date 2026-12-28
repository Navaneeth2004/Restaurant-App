import { thermalTips } from 'lib/billing/thermal/bill-lint';
import type { BillStyleSpec } from 'types/core/bill-style';

/** Advice about what prints badly on a thermal roll (most restaurants print on one). */
export default function ThermalTips({ spec }: { spec: BillStyleSpec }) {
  const tips = thermalTips(spec);
  if (tips.length === 0) return <p className="text-emerald-500/80 text-[11px]">Looks good for thermal paper.</p>;
  return (
    <ul className="space-y-1 text-[11px] text-amber-400/90 list-disc pl-4" aria-label="Thermal paper tips">
      {tips.map(t => <li key={t}>{t}</li>)}
    </ul>
  );
}
