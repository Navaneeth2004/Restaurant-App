import { useState } from 'react';
import ConfirmDialog from 'components/ui/base/ConfirmDialog';
import EmptyState from 'components/ui/feedback/EmptyState';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { useConfirmAction } from 'hooks/async/useConfirmAction';
import { useAdminLock } from 'state/admin-lock/useAdminLock';
import type { BillStyle } from 'types/core/bill-style';
import { emptyStyleForm, StyleForm, toStyleForm } from '../hooks/style-form';
import { useDesigner } from '../hooks/useDesigner';
import DesignList from './DesignList';
import StyleEditor from '../editor/StyleEditor';
import StyleTransfer from './StyleTransfer';

interface Editing { title: string; slug: string | null; form: StyleForm }

/** Admin → Bill styles: design the restaurant's own bills. The one in use is chosen under Restaurant → Bill Style. */
export default function BillStylesPanel() {
  const d = useDesigner();
  const { requirePin } = useAdminLock();
  const [editing, setEditing] = useState<Editing | null>(null);
  const confirm = useConfirmAction();
  const styles = d.list.data;

  const open = (next: Editing): void => requirePin(() => setEditing(next), 'Bill styles', 'Enter admin PIN to design bill styles');
  const askDelete = (s: BillStyle): void => confirm.ask({
    title: 'Delete this bill style?', message: `"${s.name}" is deleted. If your bills use it, they go back to the standard bill.`,
    confirmLabel: 'Delete', danger: true, action: async () => { await d.remove(s.slug); },
  });

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      {confirm.dialog && <ConfirmDialog {...confirm.dialog} />}
      <div className="flex flex-col sm:flex-row sm:items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-white font-bold text-sm">Bill styles</h2>
          <p className="text-zinc-500 text-xs mt-0.5 max-w-xl leading-relaxed">Design how your bills look, or start from a ready-made one (use Copy to change it). A style changes the layout and wording only, never the amounts. Choose the one your bills use under Restaurant → Bill Style.</p>
        </div>
        <button type="button" className="btn btn-brand btn-sm w-full sm:w-auto flex-shrink-0" onClick={() => open({ title: 'New bill style', slug: null, form: emptyStyleForm() })}>+ New style</button>
      </div>
      <ErrorNotice error={d.list.error} onRetry={d.list.reload} fallback="Could not load the bill styles" />
      {styles === null ? (!d.list.error && <PageSpinner />) : (
        styles.length === 0 ? <EmptyState title="No bill styles yet" hint="Create one, or import a file." /> : (
          <DesignList styles={styles} onEdit={s => open({ title: `Edit ${s.name}`, slug: s.slug, form: toStyleForm(s) })}
            onCopy={s => open({ title: 'New bill style', slug: null, form: toStyleForm(s, true) })} onDelete={s => requirePin(() => askDelete(s), 'Delete bill style', 'Enter admin PIN to delete this bill style')} />
        )
      )}
      <StyleTransfer onImported={d.reload} />
      {editing && <StyleEditor title={editing.title} initial={editing.form} busy={d.busy} onClose={() => setEditing(null)}
        onSave={input => { void d.save(editing.slug, input).then(ok => { if (ok) setEditing(null); }); }} />}
    </div>
  );
}
