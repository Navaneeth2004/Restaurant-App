import type { Unit } from 'types/restaurant/inventory';

/** "14.5 kg", "3 pcs". */
export const qty = (n: number, unit: Unit): string => `${n} ${unit}`;

/** The text of a typed amount, digits and one dot only. */
export const decimal = (s: string): string => {
  const t = s.replace(/[^\d.]/g, '');
  const i = t.indexOf('.');
  return (i === -1 ? t : `${t.slice(0, i + 1)}${t.slice(i + 1).replace(/\./g, '')}`).slice(0, 12);
};
