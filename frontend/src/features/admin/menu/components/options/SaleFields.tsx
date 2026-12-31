import Section from 'features/admin/menu/components/form/Section';
import { needsPrice, type MenuFormValues } from 'features/admin/menu/hooks/menu-form';

interface Props { v: MenuFormValues; sym: string; set: <K extends keyof MenuFormValues>(k: K, val: MenuFormValues[K]) => void }

const UNITS: ReadonlyArray<string> = ['kg', 'litre'];

/** How the item is priced, sold and taxed: one price, by weight, or a price typed when ordering; and its GST rate (or none). */
export default function SaleFields({ v, sym, set }: Props) {
  const mode = v.soldBy === 'weight' ? 'weight' : v.openMax.trim() !== '' ? 'open' : 'fixed';
  const pick = (m: string): void => {
    set('soldBy', m === 'weight' ? 'weight' : 'unit');
    set('openMax', m === 'open' ? (v.openMax || '1000') : '');
    if (m !== 'open') set('openMin', '');
    if (m !== 'fixed') set('variants', []);
  };
  return (
    <Section title="Price and tax">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="min-w-0"><label className="label" htmlFor="mi-soldby">How is it sold?</label>
          <select id="mi-soldby" className="input" value={mode} onChange={e => pick(e.target.value)}>
            <option value="fixed">At a fixed price</option><option value="weight">By weight</option><option value="open">At an open price</option>
          </select></div>
        {needsPrice(v) && (
          <div className="min-w-0"><label className="label" htmlFor="mi-price">{mode === 'weight' ? `Price per ${v.unit} (${sym})` : `Price (${sym})`}</label>
            <input id="mi-price" className="input" type="number" step="0.01" min="0" placeholder="0.00" value={v.price} onChange={e => set('price', e.target.value)} /></div>
        )}
        {mode === 'weight' && (
          <div className="min-w-0"><label className="label" htmlFor="mi-unit">Weighed in</label>
            <select id="mi-unit" className="input" value={v.unit} onChange={e => set('unit', e.target.value)}>{UNITS.map(u => <option key={u} value={u}>{u}</option>)}</select></div>
        )}
        {mode === 'open' && (
          <div className="min-w-0"><label className="label" htmlFor="mi-open">Highest price that can be typed ({sym})</label>
            <input id="mi-open" className="input" type="number" min="0.01" step="0.01" value={v.openMax} onChange={e => set('openMax', e.target.value)} /></div>
        )}
        {mode === 'open' && (
          <div className="min-w-0"><label className="label" htmlFor="mi-openmin">Lowest price that can be typed ({sym}, optional)</label>
            <input id="mi-openmin" className="input" type="number" min="0.01" step="0.01" placeholder="No lowest" value={v.openMin} onChange={e => set('openMin', e.target.value)} /></div>
        )}
        <div className="min-w-0"><label className="label" htmlFor="mi-code">Short code (optional)</label>
          <input id="mi-code" className="input uppercase" maxLength={8} placeholder="e.g. 12 or BRY" value={v.shortCode} onChange={e => set('shortCode', e.target.value.replace(/[^A-Za-z0-9]/g, ''))} /></div>
      </div>
      {mode === 'fixed' && v.variants.length > 0 && <p className="text-zinc-500 text-xs">This item has sizes below, so each size carries its own price.</p>}
      {mode === 'weight' && <p className="text-zinc-500 text-xs leading-relaxed">The waiter types the weight when ordering. Not available to QR customers.</p>}
      {mode === 'open' && <p className="text-zinc-500 text-xs leading-relaxed">The waiter types the price when ordering, between the lowest and the highest price. Not available to QR customers.</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="min-w-0"><label className="label" htmlFor="mi-taxmode">GST</label>
          <select id="mi-taxmode" className="input" value={v.taxMode} onChange={e => set('taxMode', e.target.value === 'none' ? 'none' : 'gst')}>
            <option value="gst">Charge GST</option><option value="none">No GST (e.g. liquor)</option>
          </select></div>
        {v.taxMode === 'gst' && (
          <div className="min-w-0"><label className="label" htmlFor="mi-taxpct">GST rate %</label>
            <input id="mi-taxpct" className="input" type="number" min="0" max="100" step="0.01" placeholder="Restaurant rate" value={v.taxPercent} onChange={e => set('taxPercent', e.target.value)} /></div>
        )}
      </div>
    </Section>
  );
}
