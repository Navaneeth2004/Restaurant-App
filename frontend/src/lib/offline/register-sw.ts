/**
 * Lets the app's screens open with no internet (public/sw.js keeps a copy). Browsers only allow this on https or
 * localhost, so a plain-http address on the restaurant network simply goes without it. Production builds only.
 */
export function registerOfflineShell(): void {
  if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${process.env.PUBLIC_URL ?? ''}/sw.js`).catch(() => undefined);
  });
}
