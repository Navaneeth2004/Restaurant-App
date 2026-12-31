import { useState } from 'react';
import type { MenuItem } from 'types/restaurant/catalog';

interface Props { items: ReadonlyArray<MenuItem>; canOrder: boolean; onFound: (item: MenuItem) => void; onMiss: (message: string) => void }

/** Type an item's short code and press Enter (a barcode scanner does exactly that) to add it. Hidden until some item has a code. */
export default function CodeEntry({ items, canOrder, onFound, onMiss }: Props) {
  const [text, setText] = useState('');
  if (!items.some(i => i.short_code)) return null;
  const go = (): void => {
    const code = text.trim().toUpperCase();
    if (!code) return;
    const item = items.find(i => i.short_code === code);
    setText('');
    if (!item) onMiss(`No item has the code ${code}`);
    else if (!canOrder) onMiss('Select a table or parcel slot first');
    else if (!item.available) onMiss(`${item.name} is not available`);
    else onFound(item);
  };
  return (
    <input aria-label="Item code" className="input w-full mb-3 uppercase" placeholder="Item code, then Enter" value={text} maxLength={8} autoComplete="off"
      onChange={e => setText(e.target.value.replace(/[^A-Za-z0-9]/g, ''))} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); go(); } }} />
  );
}
