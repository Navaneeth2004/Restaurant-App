import { useState } from 'react';
import ConfirmDialog from 'components/ui/base/ConfirmDialog';
import EmptyState from 'components/ui/feedback/EmptyState';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { useConfirmAction } from 'hooks/async/useConfirmAction';
import type { Kitchen } from 'types/restaurant/kitchens';
import { useAdminKitchens } from '../hooks/useAdminKitchens';
import KitchenRow from './KitchenRow';
import ReadyScreenLink from './ReadyScreenLink';

export default function KitchensPanel() {
  const k = useAdminKitchens();
  const [name, setName] = useState('');
  const confirm = useConfirmAction();

  const blockerOf = (kitchen: Kitchen): string | null =>
    (kitchen.is_main === 1 && k.kitchens.length > 1 ? 'Make another kitchen the main one first' : null);
  const askMain = (kitchen: Kitchen): void => confirm.ask({
    title: 'Change Main Kitchen', message: `Make "${kitchen.name}" the main kitchen? Every item without a kitchen of its own will go there.`,
    confirmLabel: 'Make main', action: async () => { await k.makeMain(kitchen.id); },
  });
  const askDelete = (kitchen: Kitchen): void => confirm.ask({
    title: 'Delete Kitchen', message: `Delete "${kitchen.name}"? Its menu items and any open orders move to the main kitchen.`,
    confirmLabel: 'Delete', danger: true, action: async () => { await k.remove(kitchen.id); },
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {confirm.dialog && <ConfirmDialog {...confirm.dialog} />}
      <div>
        <div className="flex items-center gap-3 mb-4">
          <h3 className="font-bold text-white text-sm">Kitchens</h3>
          <span className="text-[10px] font-semibold text-zinc-500 bg-zinc-800 border border-zinc-700 px-2 py-0.5 rounded-full">{k.kitchens.length}</span>
        </div>
        <form className="rounded-xl border border-surface-border bg-surface-card p-4 mb-4" onSubmit={e => { e.preventDefault(); if (name.trim()) void k.add(name.trim()).then(ok => { if (ok) setName(''); }); }}>
          <h4 className="text-zinc-400 text-xs font-semibold mb-3">Add New Kitchen</h4>
          <div className="flex gap-2">
            <input aria-label="New kitchen name" className="input flex-1" placeholder="e.g. Drinks, Ice cream…" maxLength={40} value={name} onChange={e => setName(e.target.value)} />
            <button type="submit" className="btn btn-brand flex-shrink-0" disabled={k.busy || !name.trim()}>Add</button>
          </div>
        </form>
        <p className="text-zinc-600 text-xs mb-1">Pick which kitchen makes an item when you add or edit it under Menu Items.</p>
        <p className="text-zinc-600 text-xs mb-1">The <span className="text-zinc-400">main</span> kitchen receives every item that has no kitchen of its own. The first kitchen you add is the main one.</p>
        <p className="text-zinc-600 text-xs">With two or more kitchens the Kitchen screen gets a pill bar to switch between them. With one or none it works as before.</p>
        <ReadyScreenLink />
      </div>
      <div className="space-y-2">
        {k.loading && <PageSpinner />}
        <ErrorNotice error={k.error} onRetry={k.reload} fallback="Could not load the kitchens" />
        {k.kitchens.map(kitchen => (
          <KitchenRow key={kitchen.id} kitchen={kitchen} busy={k.busy} blocker={blockerOf(kitchen)} onRename={k.rename} onMakeMain={askMain} onDelete={askDelete} />
        ))}
        {!k.loading && !k.error && k.kitchens.length === 0 && <EmptyState title="No kitchens yet" hint="Without kitchens, every order goes to one kitchen screen." />}
      </div>
    </div>
  );
}
