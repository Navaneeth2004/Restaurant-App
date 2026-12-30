import { LIMITS } from 'config/constants';

/** A problem with the GSTIN field, or null. A GSTIN that was already saved is never rejected (it may predate the check). */
export function gstinProblem(gstin: string, saved: string | null): string | null {
  const g = gstin.trim().toUpperCase();
  if (!g || g === saved) return null;
  return g.length === LIMITS.gstin ? null : `A GSTIN has ${LIMITS.gstin} characters.`;
}
