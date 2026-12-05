import { useState } from 'react';
import ConfirmDialog from 'components/ui/base/ConfirmDialog';
import EmptyState from 'components/ui/feedback/EmptyState';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { useConfirmAction } from 'hooks/async/useConfirmAction';
import type { RootBillStyle, StyleRule } from 'types/office/bill-styles';
import Badge from '../../ui/Badge';
import { emptyStyleForm, StyleForm, toStyleForm } from '../hooks/style-form';
import { useRootBillStyles } from '../hooks/useRootBillStyles';
import StyleAccess from './StyleAccess';
import StyleEditor from './StyleEditor';

interface Editing { title: string; slug: string | null; form: StyleForm }
interface Access { title: string; slug: string; rules: StyleRule[] }
const BTN = 'btn btn-sm justify-center px-2';

/** Root console → Bill styles: design the looks restaurants can pick, set prices, and decide who gets them free. */
export default function BillStylesTab() {
  const b = useRootBillStyles();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [access, setAccess] = useState<Access | null>(null);
  const confirm = useConfirmAction();
  const data = b.list.data;

  const askDelete = (s: RootBillStyle): void => confirm.ask({
    title: 'Delete this bill style?', message: `"${s.name}" disappears for every restaurant. Restaurants using it go back to the standard bill.`,
    confirmLabel: 'Delete', danger: true, action: async () => { await b.remove(s.slug); },
  });

  return (
    <div className="space-y-4">
      {confirm.dialog && <ConfirmDialog {...confirm.dialog} />}
      <div className="flex flex-col sm:flex-row sm:items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-white font-bold text-sm">Bill styles</h2>
          <p className="text-zinc-500 text-xs mt-0.5 max-w-xl leading-relaxed">The looks restaurants can choose for their bills. A style changes the design and wording only, never the amounts. Free styles (price 0) are open to everyone; a paid one stays locked until a rule below unlocks it. Turn the whole feature off under Screen switches.</p>
        </div>
        <button type="button" className="btn btn-brand btn-sm w-full sm:w-auto flex-shrink-0" onClick={() => setEditing({ title: 'New bill style', slug: null, form: emptyStyleForm() })}>+ New style</button>
      </div>
      <ErrorNotice error={b.list.error} onRetry={b.list.reload} fallback="Could not load the bill styles" />
      {data === null ? (!b.list.error && <PageSpinner />) : (
        <>
          <section className="rounded-xl border border-surface-border bg-surface-card px-4 py-3 flex items-center gap-3 flex-wrap">
            <div className="min-w-0 flex-1"><p className="text-white text-sm font-semibold">Every style</p><p className="text-zinc-500 text-xs">Rules for all styles at once, for example "everything is free on Premium".{data.global_rules.length > 0 ? ` ${data.global_rules.length} rule(s) set.` : ''}</p></div>
            <button type="button" className="btn btn-sm" onClick={() => setAccess({ title: 'Access to every style', slug: '_all', rules: data.global_rules })}>Access…</button>
          </section>
          {data.styles.length === 0 ? <EmptyState title="No bill styles yet" hint="Create one to let restaurants choose it." /> : (
            <ul className="rounded-xl border border-surface-border bg-surface-card divide-y divide-surface-border overflow-hidden">
              {data.styles.map(s => (
                <li key={s.slug} className="px-4 py-3.5 space-y-3 sm:space-y-0 sm:flex sm:items-center sm:gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap"><span className="text-white text-sm font-semibold">{s.name}</span><span className="font-mono text-[10px] text-zinc-500">{s.slug}</span></div>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <Badge tone={s.price > 0 ? 'amber' : 'green'}>{s.price > 0 ? `price ${s.price}` : 'free'}</Badge>
                      {!s.published && <Badge>unpublished</Badge>}
                      {s.rules.length > 0 && <Badge tone="indigo">{`${s.rules.length} rule${s.rules.length === 1 ? '' : 's'}`}</Badge>}
                    </div>
                    {s.description && <p className="text-zinc-500 text-xs mt-1.5">{s.description}</p>}
                  </div>
                  <div className="grid grid-cols-4 gap-2 sm:flex sm:flex-shrink-0">
                    <button type="button" className={BTN} onClick={() => setEditing({ title: `Edit ${s.name}`, slug: s.slug, form: toStyleForm(s) })}>Edit</button>
                    <button type="button" className={BTN} onClick={() => setEditing({ title: 'New bill style', slug: null, form: toStyleForm(s, true) })}>Copy</button>
                    <button type="button" className={BTN} onClick={() => setAccess({ title: `Access to ${s.name}`, slug: s.slug, rules: s.rules })}>Access</button>
                    <button type="button" className={`${BTN} btn-danger`} onClick={() => askDelete(s)}>Delete</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {editing && <StyleEditor title={editing.title} initial={editing.form} busy={b.busy} onClose={() => setEditing(null)}
        onSave={input => { void b.save(editing.slug, input).then(ok => { if (ok) setEditing(null); }); }} />}
      {access && <StyleAccess title={access.title} rules={access.rules} busy={b.busy} onClose={() => setAccess(null)}
        onSave={rules => { void b.saveRules(access.slug, rules).then(ok => { if (ok) setAccess(null); }); }} />}
    </div>
  );
}
