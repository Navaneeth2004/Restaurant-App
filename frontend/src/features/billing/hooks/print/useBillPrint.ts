import { useCallback, useEffect } from 'react';

const PRINTING = 'bill-printing';

/**
 * Printing a bill. While the browser prints, the page carries `bill-printing`, so a styled bill is drawn as thermal black and white
 * (thermal.css), whether printing starts from our button or from Ctrl+P. The returned function waits for the fonts first, so a web
 * font is never missing from the paper.
 */
export function useBillPrint(): () => void {
  useEffect(() => {
    const root = document.documentElement;
    const on = (): void => { root.classList.add(PRINTING); };
    const off = (): void => { root.classList.remove(PRINTING); };
    window.addEventListener('beforeprint', on);
    window.addEventListener('afterprint', off);
    return () => { window.removeEventListener('beforeprint', on); window.removeEventListener('afterprint', off); off(); };
  }, []);
  return useCallback(() => { void Promise.resolve(document.fonts?.ready).then(() => window.print()); }, []);
}
