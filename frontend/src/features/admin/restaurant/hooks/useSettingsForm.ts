import { useCallback, useMemo, useState } from 'react';
import { setKitchenKot } from 'api/restaurant/kitchens.api';
import { updateSettings, uploadLogo } from 'api/restaurant/settings.api';
import { useToastAction } from 'hooks/async/useToastAction';
import { useAdminLock } from 'state/admin-lock/useAdminLock';
import { useSettingsState } from 'state/settings/useSettings';
import { useToast } from 'state/toast/useToast';
import { fromSettings, FormKey, FormShape, logoProblem, toPatch, validateSettings } from './settings-form';

/**
 * The form is "server values + the fields the user changed". Nothing is copied into state on load, so a settings
 * update from another device shows up immediately in untouched fields and never overwrites what is being typed.
 * With the admin lock on, saving asks for the admin PIN first (the server refuses locked writes without it).
 */
export function useSettingsForm() {
  const { settings, refresh } = useSettingsState();
  const toast = useToast();
  const { requirePin } = useAdminLock();
  const base = useMemo(() => fromSettings(settings), [settings]);
  const [edits, setEdits] = useState<Partial<FormShape>>({});
  const [logo, setLogo] = useState<File | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);
  // which kitchens use printed tickets: chosen here, saved with everything else (one admin PIN)
  const [kitchenKot, setKitchenKotEdits] = useState<Record<number, boolean>>({});
  const { busy, run } = useToastAction();

  const form = useMemo<FormShape>(() => ({ ...base, ...edits }), [base, edits]);
  const set = useCallback((key: FormKey, value: string) => setEdits(e => ({ ...e, [key]: value })), []);
  const changedKeys = (Object.keys(edits) as FormKey[]).filter(k => edits[k] !== base[k]);
  const dirty = changedKeys.length > 0 || logo !== null || removeLogo || Object.keys(kitchenKot).length > 0;
  /** `saved` is what the server has now: choosing it again drops the edit. */
  const chooseKitchenKot = useCallback((id: number, enabled: boolean, saved: boolean) => setKitchenKotEdits(e => {
    const { [id]: _dropped, ...rest } = e;
    return enabled === saved ? rest : { ...rest, [id]: enabled };
  }), []);
  const problem = validateSettings(form);

  /** A file the server would refuse is turned down here, so no failing upload request is ever sent. */
  const pickLogo = useCallback((f: File | null) => {
    const bad = f ? logoProblem(f) : null;
    if (bad) { toast(bad, 'error'); return; }
    setLogo(f);
    if (f) setRemoveLogo(false);
  }, [toast]);
  const dropLogo = useCallback(() => { setLogo(null); setRemoveLogo(true); }, []);

  const save = useCallback((): void => requirePin(() => {
    void run(async () => {
      let logoUrl = settings.logo_url ?? '';
      if (logo) logoUrl = (await uploadLogo(logo)).logo_url;
      else if (removeLogo) logoUrl = '';
      // the server files every local day by this offset; it is set once (the first device to ask), so only fill it when missing
      const zone = settings.tz_offset_min ? {} : { tz_offset_min: String(-new Date().getTimezoneOffset()) };
      await updateSettings({ ...toPatch(form), ...zone, logo_url: logoUrl });
      for (const [id, enabled] of Object.entries(kitchenKot)) await setKitchenKot(Number(id), enabled);
      setEdits({}); setLogo(null); setRemoveLogo(false); setKitchenKotEdits({});
      refresh();
    }, { success: 'Settings saved', failure: 'Failed to save the settings' });
  }, 'Save settings', 'Enter admin PIN to save these changes'), [requirePin, run, settings.logo_url, settings.tz_offset_min, logo, removeLogo, kitchenKot, form, refresh]);

  return { form, set, kitchenKot, chooseKitchenKot, dirty, problem, busy, save, logo, removeLogo, pickLogo, dropLogo, currentLogoUrl: settings.logo_url ?? '' };
}

export type SettingsFormState = ReturnType<typeof useSettingsForm>;
