import SectionCard from 'components/ui/base/SectionCard';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import Spinner from 'components/ui/feedback/Spinner';
import { useSettings } from 'state/settings/useSettings';
import { useBillStyles } from '../hooks/useBillStyles';
import StyleCard from './StyleCard';

/** Restaurant settings: choose how bills look. Only the design and wording change; amounts and tax never do. */
export default function BillStylesSection() {
  const b = useBillStyles();
  const sym = useSettings().currency_symbol || '₹';
  const styles = b.data ?? [];
  return (
    <SectionCard title="Bill Style" desc="Choose how your bills look on screen and on paper. Only the design and wording change: amounts and tax are never touched.">
      <ErrorNotice error={b.error} onRetry={b.reload} fallback="Could not load the bill styles" />
      {b.data === null ? (!b.error && <Spinner className="w-4 h-4 border-zinc-700 border-t-brand-500" />) : styles.length === 0 ? (
        <p className="text-zinc-600 text-xs">No bill styles are available yet.</p>
      ) : (
        <>
          {styles.some(s => s.selected) && <button type="button" className="btn btn-sm mb-3" disabled={b.busy} onClick={() => { void b.use(null); }}>Use the standard bill</button>}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {styles.map(s => <StyleCard key={s.slug} style={s} sym={sym} busy={b.busy} onUse={slug => { void b.use(slug); }} onRequest={x => { void b.requestUnlock(x); }} />)}
          </div>
        </>
      )}
    </SectionCard>
  );
}
