import { PAYMENT_METHODS } from 'config/payment';
import { formatMoney } from 'lib/format/money';
import type { AdvancedReport } from 'types/office/reports';
import BarList from './BarList';

interface Part { label: string; revenue: number; sub: string }

function rows(parts: ReadonlyArray<Part>, sym: string) {
  const total = parts.reduce((s, p) => s + p.revenue, 0);
  return parts.map(p => ({ label: p.label, value: formatMoney(p.revenue, sym), pct: total > 0 ? (p.revenue / total) * 100 : 0, sub: p.sub }));
}
const payLabel = (key: string): string => PAYMENT_METHODS.find(m => m.key === key)?.label ?? (key === 'unknown' ? 'Not recorded' : key);
const visits = (n: number): string => `${n} visit${n === 1 ? '' : 's'}`;

/** Where the money comes from: categories, payment methods, dine-in vs parcel. */
export default function MixPanels({ report: r, sym }: { report: AdvancedReport; sym: string }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <BarList title="Category Mix" subtitle="Share of sales" rows={rows(r.categories.map(c => ({ label: c.name, revenue: c.revenue, sub: `${c.qty} sold · ${c.share}%` })), sym)} color="#10b981" />
      <BarList title="Payment Mix" subtitle="Revenue by method" rows={rows(r.payments.map(p => ({ label: payLabel(p.method), revenue: p.revenue, sub: visits(p.count) })), sym)} color="#3b82f6" />
      <BarList title="Dine In vs Parcel" subtitle="Revenue by order type" rows={rows(r.types.map(t => ({ label: t.type === 'parcel' ? 'Parcel' : 'Dine In', revenue: t.revenue, sub: visits(t.count) })), sym)} color="#a855f7" />
    </div>
  );
}
