import { useState } from 'react';
import { updateSettings } from 'api/restaurant/settings.api';
import { useToastAction } from 'hooks/async/useToastAction';
import { useSettings } from 'state/settings/useSettings';
import type { SettingsPatch } from 'types/core/settings';

export const DEFAULT_AMOUNTS = { leak_discount_amount: '500', leak_short_amount: '100', leak_shift_diff: '100' } as const;
type AmountKey = keyof typeof DEFAULT_AMOUNTS;
type FlagKey = 'leak_alerts' | 'leak_email' | 'leak_cancel' | 'leak_comp' | 'leak_delete' | 'leak_credit' | 'leak_edit' | 'leak_late';

/** Leak Guard settings. Each switch saves at once; an amount saves when you leave the box (empty = never alert on it). */
export function useLeakGuard() {
  const s = useSettings();
  const { busy, run } = useToastAction();
  const [typed, setTyped] = useState<Partial<Record<AmountKey, string>>>({});

  const save = (patch: SettingsPatch): Promise<boolean> => run(() => updateSettings(patch), { failure: 'Could not save the alert settings' });
  const flag = (key: FlagKey, fallback: boolean): boolean => (s[key] === undefined || s[key] === '' ? fallback : s[key] === 'true');
  const amount = (key: AmountKey): string => typed[key] ?? (s[key] === undefined ? DEFAULT_AMOUNTS[key] : s[key] ?? '');
  const commit = async (key: AmountKey): Promise<void> => {
    const text = (typed[key] ?? '').trim();
    if (typed[key] === undefined || text === (s[key] ?? DEFAULT_AMOUNTS[key])) return;
    if (await save({ [key]: text })) setTyped(t => { const { [key]: _gone, ...rest } = t; return rest; });
  };
  return { busy, flag, amount, toggle: (key: FlagKey, fallback: boolean) => save({ [key]: flag(key, fallback) ? 'false' : 'true' }), type: (key: AmountKey, v: string) => setTyped(t => ({ ...t, [key]: v })), commit };
}
