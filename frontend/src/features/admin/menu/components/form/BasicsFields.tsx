import type { MenuFormValues } from 'features/admin/menu/hooks/menu-form';
import type { Category } from 'types/restaurant/catalog';
import type { Kitchen } from 'types/restaurant/kitchens';

interface Props {
  v: MenuFormValues; categories: ReadonlyArray<Category>; kitchens: ReadonlyArray<Kitchen>;
  set: <K extends keyof MenuFormValues>(k: K, val: MenuFormValues[K]) => void;
}

/** Name, description, category and kitchen. */
export default function BasicsFields({ v, categories, kitchens, set }: Props) {
  return (
    <>
      <div><label className="label" htmlFor="mi-name">Name</label><input id="mi-name" className="input" placeholder="Crispy Wings" maxLength={80} value={v.name} onChange={e => set('name', e.target.value)} autoFocus /></div>
      <div><label className="label" htmlFor="mi-desc">Description</label><textarea id="mi-desc" className="input resize-none" rows={2} maxLength={200} placeholder="Short description…" value={v.description} onChange={e => set('description', e.target.value)} /></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="min-w-0"><label className="label" htmlFor="mi-cat">Category</label>
          <select id="mi-cat" className="input" value={v.categoryId} onChange={e => set('categoryId', e.target.value)}>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        {kitchens.length > 0 && (
          <div className="min-w-0"><label className="label" htmlFor="mi-kitchen">Kitchen</label>
            <select id="mi-kitchen" className="input" value={v.kitchenId} onChange={e => set('kitchenId', e.target.value)}>
              <option value="">Main kitchen (default)</option>
              {kitchens.map(k => <option key={k.id} value={k.id}>{k.name}</option>)}
            </select></div>
        )}
      </div>
    </>
  );
}
