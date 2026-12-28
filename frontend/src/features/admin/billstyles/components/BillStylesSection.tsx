import { useState } from 'react';
import SectionCard from 'components/ui/base/SectionCard';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import Spinner from 'components/ui/feedback/Spinner';
import StylePreviewModal from 'features/billing/preview/StylePreviewModal';
import { useSettings } from 'state/settings/useSettings';
import type { AvailableBillStyle } from 'types/core/bill-style';
import { useBillStyles } from '../hooks/useBillStyles';
import ParcelStyleRow from './ParcelStyleRow';
import StyleCard from './StyleCard';

const NONE: AvailableBillStyle[] = [];
const SEARCH_FROM = 6;

/**
 * Restaurant settings: choose how bills look. Closed by default (one line: the style in use), so a long list never pushes the
 * other settings down; opened, the styles sit in a box of limited height that scrolls, with a search once there are many.
 */
export default function BillStylesSection() {
  const b = useBillStyles();
  const sym = useSettings().currency_symbol || '₹';
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [previewing, setPreviewing] = useState<AvailableBillStyle | null>(null);
  const styles = b.data ?? NONE;
  const current = styles.find(s => s.selected);
  const needle = q.trim().toLowerCase();
  const shown = needle ? styles.filter(s => s.name.toLowerCase().includes(needle)) : styles;

  return (
    <SectionCard title="Bill Style" desc="Choose how your bills look on screen and on paper. Only the design and wording change: amounts and tax are never touched.">
      <ErrorNotice error={b.error} onRetry={b.reload} fallback="Could not load the bill styles" />
      {b.data === null ? (!b.error && <Spinner className="w-4 h-4 border-zinc-700 border-t-brand-500" />) : styles.length === 0 ? (
        <p className="text-zinc-600 text-xs">No bill styles are available yet.</p>
      ) : (
        <>
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm text-zinc-400 flex-1 min-w-0 truncate">{b.parcelChoice === '' ? 'Using' : 'Dine-in bills'}: <span className="text-white font-semibold">{current ? current.name : 'Standard bill'}</span></p>
            {current && <button type="button" className="btn btn-sm" disabled={b.busy} onClick={() => { void b.use(null); }}>Use the standard bill</button>}
            <button type="button" className="btn btn-sm" aria-expanded={open} onClick={() => setOpen(o => !o)}>{open ? 'Hide styles' : `Browse styles (${styles.length})`}</button>
          </div>
          {b.parcelChoice !== null && <ParcelStyleRow styles={styles} value={b.parcelChoice} standard={b.PARCEL_STANDARD} busy={b.busy} onPick={v => { void b.useForParcels(v); }} />}
          {open && (
            <div className="mt-3 space-y-2">
              {styles.length > SEARCH_FROM && <input aria-label="Search bill styles" className="input py-1.5 text-xs" placeholder="Search styles…" value={q} onChange={e => setQ(e.target.value)} />}
              <div className="max-h-[26rem] overflow-y-auto pr-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {shown.map(s => <StyleCard key={s.slug} style={s} sym={sym} busy={b.busy} onUse={slug => { void b.use(slug); }} onRequest={x => { void b.requestUnlock(x); }} onPreview={setPreviewing} />)}
                </div>
                {shown.length === 0 && <p className="text-zinc-600 text-xs py-4 text-center">No style matches.</p>}
              </div>
            </div>
          )}
        </>
      )}
      {previewing && <StylePreviewModal name={previewing.name} spec={previewing.spec} onClose={() => setPreviewing(null)} />}
    </SectionCard>
  );
}
