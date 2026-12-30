/** The restaurant's own bill charges, kept in the setting `bill_charges` as JSON. Values stay text while they are being typed. */
export interface ChargeRow { label: string; type: 'percent' | 'fixed'; value: string; applies: 'all' | 'dine_in' | 'parcel' }

export const MAX_CHARGES = 6;
export const blankCharge = (): ChargeRow => ({ label: '', type: 'percent', value: '', applies: 'all' });

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** The saved JSON as rows; anything unreadable gives none. */
export function parseCharges(json: string | undefined): ChargeRow[] {
  if (!json) return [];
  try {
    const list: unknown = JSON.parse(json);
    if (!Array.isArray(list)) return [];
    return list.filter(isRecord).map(c => ({
      label: typeof c.label === 'string' ? c.label : '',
      type: c.type === 'fixed' ? 'fixed' : 'percent',
      value: c.value === undefined || c.value === null ? '' : String(c.value),
      applies: c.applies === 'dine_in' || c.applies === 'parcel' ? c.applies : 'all',
    }));
  } catch { return []; }
}

export const stringifyCharges = (rows: ReadonlyArray<ChargeRow>): string => JSON.stringify(rows.map(r => ({ ...r, label: r.label.trim() })));

/** null when the charges may be saved, else what to fix (mirrors the server). */
export function chargesProblem(rows: ReadonlyArray<ChargeRow>): string | null {
  if (rows.length > MAX_CHARGES) return `At most ${MAX_CHARGES} bill charges.`;
  for (const r of rows) {
    const name = r.label.trim();
    if (!name) return 'Every bill charge needs a name (for example Packing).';
    const n = Number(r.value);
    if (r.value.trim() === '' || !Number.isFinite(n) || n < 0 || n > (r.type === 'percent' ? 100 : 100000)) return `The amount of "${name}" must be ${r.type === 'percent' ? 'between 0 and 100 %' : '0 or more'}.`;
  }
  return null;
}
