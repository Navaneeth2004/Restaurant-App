import { useCallback, useState } from 'react';
import { AlertKind, AlertPrefs, loadAlertPrefs, saveAlertPrefs } from './alert-prefs';

export function useAlertPrefs() {
  const [prefs, setPrefs] = useState<AlertPrefs>(loadAlertPrefs);
  const toggle = useCallback((kind: AlertKind) => setPrefs(p => {
    const next = { ...p, [kind]: !p[kind] };
    saveAlertPrefs(next);
    return next;
  }), []);
  return { prefs, toggle };
}
