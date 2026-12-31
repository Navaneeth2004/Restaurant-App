import { useState } from 'react';
import EmptyState from 'components/ui/feedback/EmptyState';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import { itemQuantity, stockUse } from 'lib/orders/cart';
import { needsChoice } from 'lib/orders/items/item-options';
import { useSettings } from 'state/settings/useSettings';
import { useToast } from 'state/toast/useToast';
import type { MenuItem } from 'types/restaurant/catalog';
import type { WaiterState } from '../../hooks/useWaiter';
import ItemPickerModal from 'components/picker/ItemPickerModal';
import CodeEntry from './CodeEntry';
import MenuCard from './MenuCard';

interface Props { w: WaiterState; stepper: boolean; cols: string }

export default function MenuGrid({ w, stepper, cols }: Props) {
  const sym = useSettings().currency_symbol || '₹';
  const { items, loading, error, reload } = w.menu;
  const toast = useToast();
  const [picking, setPicking] = useState<MenuItem | null>(null);
  /** A counted item cannot be added beyond what is left (a half portion uses half). An item that needs a choice opens the picker. */
  const add = (item: MenuItem): void => {
    const left = item.stock_count == null ? null : Math.max(0, item.stock_count);
    if (left !== null && stockUse(w.carts.cart, item.id) >= left) { toast(left === 0 ? `${item.name} is sold out` : `Only ${left} ${item.name} left`, 'error'); return; }
    if (needsChoice(item)) setPicking(item);
    else w.carts.add(item);
  };
  const shown = items.filter(m => m.category_id === w.categoryId);
  return (
    <>
      <CodeEntry items={items} canOrder={!!w.table} onFound={add} onMiss={m => toast(m, 'error')} />
      {error && items.length === 0 ? <ErrorNotice error={error} onRetry={reload} fallback="Could not load the menu" /> : null}
      {!loading && !error && shown.length === 0 && <EmptyState title="No items in this category" />}
      <div className={`grid ${cols} gap-3`}>
        {shown.map(item => (
          <MenuCard key={item.id} item={item} sym={sym} stepper={stepper && !needsChoice(item)} qty={itemQuantity(w.carts.cart, item.id)}
            canOrder={!!item.available && !!w.table} onAdd={add} onDecrease={w.carts.decrease} />
        ))}
      </div>
      {picking && <ItemPickerModal item={picking} sym={sym} onAdd={w.carts.addLine} onClose={() => setPicking(null)} />}
    </>
  );
}
