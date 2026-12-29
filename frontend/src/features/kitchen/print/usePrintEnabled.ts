import { useCallback, useState } from 'react';
import { STORAGE } from 'config/storage-keys';

function read(): boolean {
  try { return localStorage.getItem(STORAGE.kotPrinting) === 'true'; } catch { return false; }
}

/** Whether THIS device prints the kitchen tickets. Per device: only the screen next to the printer switches it on. */
export function usePrintEnabled(): [boolean, () => void] {
  const [on, setOn] = useState(read);
  const toggle = useCallback(() => setOn(v => {
    try { localStorage.setItem(STORAGE.kotPrinting, String(!v)); } catch { /* storage unavailable: it lasts until the page is reloaded */ }
    return !v;
  }), []);
  return [on, toggle];
}
