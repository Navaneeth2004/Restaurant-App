import { parseNumber } from 'lib/input/input';

/** A typed money amount: a number of zero or more, or null when it is empty or not a number. */
export const amountOf = (raw: string): number | null => {
  const n = parseNumber(raw);
  return n !== null && n >= 0 ? n : null;
};
