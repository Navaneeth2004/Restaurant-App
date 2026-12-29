import { useCallback, useState } from 'react';
import { STORAGE } from 'config/storage-keys';

type Flags = Record<string, boolean>;

function readAll(): Flags {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE.kotPrinting) ?? '{}');
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Flags) : {};
  } catch { return {}; }
}
const keyOf = (kitchenId: number | null): string => (kitchenId === null ? 'none' : String(kitchenId));

/**
 * Whether THIS device prints the tickets of ONE kitchen (for restaurants without the print helper). It is kept per kitchen on this device,
 * so switching it on for one kitchen leaves the others as they were, and another device has its own choice.
 */
export function usePrintEnabled(kitchenId: number | null): [boolean, () => void] {
  const [flags, setFlags] = useState<Flags>(readAll);
  const key = keyOf(kitchenId);
  const toggle = useCallback(() => setFlags(prev => {
    const next = { ...prev, [key]: !prev[key] };
    try { localStorage.setItem(STORAGE.kotPrinting, JSON.stringify(next)); } catch { /* storage unavailable: it lasts until the page is reloaded */ }
    return next;
  }), [key]);
  return [flags[key] === true, toggle];
}
