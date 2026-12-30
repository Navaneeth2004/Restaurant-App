import { useState } from 'react';
import Modal from 'components/ui/base/Modal';
import Spinner from 'components/ui/feedback/Spinner';
import Toggle from 'components/ui/base/Toggle';
import { API_ORIGIN } from 'config/env';
import { useObjectUrl } from 'hooks/browser/useObjectUrl';
import { useSettings } from 'state/settings/useSettings';
import type { AddonGroup, Category, MenuItem } from 'types/restaurant/catalog';
import type { Kitchen } from 'types/restaurant/kitchens';
import { FEATURE } from 'state/features/feature-keys';
import { useFeatures } from 'state/features/useFeatures';
import { buildMenuFormData, MenuFormValues, startValues, validateMenuForm, variantInputs } from 'features/admin/menu/hooks/menu-form';
import BasicsFields from './form/BasicsFields';
import CountFields from './form/CountFields';
import PhotoField from './form/PhotoField';
import Section from './form/Section';
import AddonLinks from './options/AddonLinks';
import SaleFields from './options/SaleFields';
import VariantsEditor from './options/VariantsEditor';

const NO_KITCHENS: ReadonlyArray<Kitchen> = [];
const NO_GROUPS: ReadonlyArray<AddonGroup> = [];

/** What is saved with the item in separate calls: its portions and the add-on groups it offers. */
export interface MenuExtras { variants: ReturnType<typeof variantInputs>; groupIds: number[] }
interface Props {
  item?: MenuItem; categories: ReadonlyArray<Category>; kitchens?: ReadonlyArray<Kitchen>; groups?: ReadonlyArray<AddonGroup>; busy: boolean;
  onSave: (fd: FormData, extras: MenuExtras) => void; onClose: () => void;
}

/** Add or edit a menu item. Full screen on a phone; on a larger screen a wide dialog with the title and the buttons always in view. */
export default function MenuItemModal({ item, categories, kitchens = NO_KITCHENS, groups = NO_GROUPS, busy, onSave, onClose }: Props) {
  const sym = useSettings().currency_symbol || '₹';
  const [v, setV] = useState<MenuFormValues>(() => startValues(item, String(item?.category_id ?? categories[0]?.id ?? '')));
  const counts = useFeatures().isOn(FEATURE.inventoryCounts);
  const [problem, setProblem] = useState<string | null>(null);
  const picked = useObjectUrl(v.image);
  const preview = picked ?? (item?.image_path ? `${API_ORIGIN}${item.image_path}` : null);
  const title = item ? 'Edit Item' : 'Add Menu Item';
  const set = <K extends keyof MenuFormValues>(k: K, val: MenuFormValues[K]): void => { setV(p => ({ ...p, [k]: val })); setProblem(null); };
  const pick = (f: File | undefined): void => { if (f && f.type.startsWith('image/')) setV(p => ({ ...p, image: f })); };
  const submit = (): void => { const msg = validateMenuForm(v); if (msg) setProblem(msg); else onSave(buildMenuFormData(v), { variants: variantInputs(v.variants), groupIds: v.groupIds }); };

  return (
    <Modal title={title} className="max-w-3xl" padded={false} sheet showClose onClose={onClose}>
      <form className="flex flex-col min-h-full" onSubmit={e => { e.preventDefault(); submit(); }}>
        <header className="sticky top-0 z-[5] bg-surface-card border-b border-surface-border px-5 py-4 pr-14"><h3 className="font-bold text-white text-base">{title}</h3></header>
        <div className="flex-1 px-5 py-4 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            <div className="lg:col-span-3"><Section title="Details"><BasicsFields v={v} categories={categories} kitchens={kitchens} set={set} /></Section></div>
            <div className="lg:col-span-2"><Section title="Photo"><PhotoField preview={preview} hasNew={!!v.image} hasSaved={!!item?.image_path} onPick={pick} onDiscard={() => setV(p => ({ ...p, image: null }))} /></Section></div>
          </div>
          <SaleFields v={v} sym={sym} set={set} />
          {v.soldBy === 'unit' && v.openMax.trim() === '' && <VariantsEditor rows={v.variants} sym={sym} onChange={rows => set('variants', rows)} />}
          <AddonLinks groups={groups} picked={v.groupIds} onChange={ids => set('groupIds', ids)} />
          <Section title="Availability">
            <div className="flex items-center gap-2.5"><Toggle enabled={v.available} label="Available to order" onChange={() => set('available', !v.available)} /><span className="text-sm text-zinc-300">Available to order</span></div>
            {counts && <CountFields count={v.stockCount} start={v.stockStart} onCount={x => set('stockCount', x)} onStart={x => set('stockStart', x)} />}
          </Section>
          {problem && <p role="alert" className="px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">{problem}</p>}
        </div>
        <footer className="sticky bottom-0 z-[5] bg-surface-card border-t border-surface-border px-5 py-3 flex gap-2">
          <button type="button" className="btn flex-1" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-brand flex-1" disabled={busy}>{busy ? <Spinner /> : item ? 'Save Changes' : 'Add Item'}</button>
        </footer>
      </form>
    </Modal>
  );
}
