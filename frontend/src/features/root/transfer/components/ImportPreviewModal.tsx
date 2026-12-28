import Modal from 'components/ui/base/Modal';
import Badge, { Tone } from 'components/ui/feedback/Badge';
import Spinner from 'components/ui/feedback/Spinner';
import { formatDateTime } from 'lib/format/local-time';
import type { ImportPreview } from 'types/office/transfer';
import CountList from './CountList';

type Entry = ImportPreview['restaurant_list'][number];
interface Props { preview: ImportPreview | null; busy: boolean; onCancel: () => void; onConfirm: () => void }

function badgeFor(r: Entry): { tone: Tone; text: string } {
  if (r.status === 'invalid') return { tone: 'red', text: "Can't import" };
  if (r.status === 'exists') return { tone: 'grey', text: 'Already here' };
  return r.with_data ? { tone: 'green', text: 'New · with data' } : { tone: 'amber', text: 'New · empty' };
}

const CONTAINS: ReadonlyArray<[keyof ImportPreview['includes'], string]> = [['tenants', 'Restaurant data'], ['tickets', 'Tickets'], ['audit', 'Audit log']];

/** Shown when "Import file" is pressed: what will be added, what is kept as it is, and what to expect. Nothing is written yet. */
export default function ImportPreviewModal({ preview: p, busy, onCancel, onConfirm }: Props) {
  const rows = p ? [
    { label: 'Subscriptions', ...p.subscriptions }, { label: 'Screen switches', ...p.switches },
    { label: 'Bill styles', ...p.bill_styles }, { label: 'Bill style rules', ...p.bill_style_rules }, { label: 'Bill style pictures', ...p.bill_assets },
    { label: 'Owners', ...p.owners },
    { label: 'Restaurants', ...p.restaurants }, { label: 'Tickets', ...p.tickets }, { label: 'Audit entries', ...p.audit },
  ] : [];
  const total = rows.reduce((s, r) => s + r.add, 0);
  const emptyNew = p ? p.restaurant_list.filter(r => r.status === 'new' && !r.with_data).length : 0;
  const contains = p ? CONTAINS.filter(([k]) => p.includes[k]).map(([, label]) => label) : [];

  return (
    <Modal title="Review import" className="max-w-lg" sheet showClose={!busy} onClose={busy ? undefined : onCancel} z={70}>
      <div className="space-y-4">
        <h3 className="font-bold text-white text-base pr-10">Review before importing</h3>
        {!p ? (
          <div className="flex items-center justify-center gap-2 py-12 text-zinc-400 text-sm"><Spinner className="w-4 h-4 border-zinc-700 border-t-brand-500" />Reading the file…</div>
        ) : (
          <>
            <div role="note" className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-400 leading-relaxed">
              <span className="font-semibold">Nothing is overwritten or deleted.</span> Anything that already exists on this server is kept exactly as it is and skipped.
            </div>
            <p className="text-zinc-400 text-xs leading-relaxed">
              Exported {p.created_at ? formatDateTime(p.created_at) : 'at an unknown time'}. Contains: {contains.length ? contains.join(', ') : 'accounts only, no restaurant data'}.
            </p>
            <CountList rows={rows} addLabel="new" skipLabel="kept" />
            {p.restaurant_list.length > 0 && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1.5">Restaurants in the file</p>
                <ul className="max-h-52 overflow-y-auto rounded-lg border border-surface-border divide-y divide-surface-border/60">
                  {p.restaurant_list.map(r => (
                    <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2">
                      <span className="min-w-0"><span className="block text-sm text-zinc-200 truncate">{r.name}</span><span className="block font-mono text-[10px] text-zinc-600">{r.id}</span></span>
                      <span className="flex-shrink-0"><Badge tone={badgeFor(r).tone}>{badgeFor(r).text}</Badge></span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {emptyNew > 0 && <p role="note" className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-400 leading-relaxed">{emptyNew} new restaurant{emptyNew === 1 ? ' has' : 's have'} no data in this file. {emptyNew === 1 ? 'It gets' : 'They get'} a fresh database and a new admin PIN, shown once after the import.</p>}
            {total === 0 && <p className="text-zinc-500 text-xs">There is nothing new in this file: everything already exists here.</p>}
          </>
        )}
        <div className="flex gap-2 pt-1">
          <button type="button" className="btn flex-1" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="button" className="btn btn-brand flex-1" onClick={onConfirm} disabled={busy || !p || total === 0}>{busy && p ? <><Spinner />Importing…</> : 'Import now'}</button>
        </div>
      </div>
    </Modal>
  );
}
