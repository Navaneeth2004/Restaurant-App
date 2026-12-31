import { LIMITS } from 'config/constants';
import { clamp } from 'lib/input/input';
import { isHexColor } from 'lib/browser/color';
import type { Settings, SettingsPatch } from 'types/core/settings';
import { chargesProblem, parseCharges, stringifyCharges } from './charges/charges';

export interface FormShape {
  restaurant_name: string; address: string; phone: string; bill_footer: string;
  tax_percent: string; currency_symbol: string; kitchen_overdue_mins: string; brand_color: string;
  gstin: string; legal_name: string; state_name: string; sac_code: string; b2b_enabled: string;
  upi_id: string; upi_name: string; review_url: string; social_handles: string; offer_text: string; offer_days: string; fssai: string;
  report_email_enabled: string; report_email_time: string; report_email_to: string;
  kitchen_output: string; kot_paper_mm: string;
  counts_auto_reset: string; counts_reset_time: string;
  day_start_min: string;
  round_off: string;
  supervisor_discount_cap: string; supervisor_comp: string; cancel_grace_seconds: string; require_open_shift: string;
  /** The restaurant's bill charges as JSON (see hooks/charges.ts). */
  bill_charges: string;
}
export type FormKey = keyof FormShape;

export const fromSettings = (s: Settings): FormShape => ({
  restaurant_name: s.restaurant_name ?? '', address: s.address ?? '', phone: s.phone ?? '', bill_footer: s.bill_footer ?? '',
  tax_percent: s.tax_percent ?? '5', currency_symbol: s.currency_symbol ?? '₹', kitchen_overdue_mins: s.kitchen_overdue_mins ?? '20',
  brand_color: s.brand_color ?? '', gstin: s.gstin ?? '', legal_name: s.legal_name ?? '', state_name: s.state_name || 'Kerala',
  sac_code: s.sac_code || '9963', b2b_enabled: s.b2b_enabled || 'false',
  upi_id: s.upi_id ?? '', upi_name: s.upi_name ?? '', review_url: s.review_url ?? '', social_handles: s.social_handles ?? '',
  offer_text: s.offer_text ?? '', offer_days: s.offer_days ?? '', fssai: s.fssai ?? '',
  report_email_enabled: s.report_email_enabled || 'false', report_email_time: s.report_email_time || '23:00', report_email_to: s.report_email_to ?? '',
  kitchen_output: s.kitchen_output || 'screen', kot_paper_mm: s.kot_paper_mm || '58',
  counts_auto_reset: s.counts_auto_reset || 'false', counts_reset_time: s.counts_reset_time || '06:00',
  day_start_min: s.day_start_min || '0',
  round_off: s.round_off || '0',
  supervisor_discount_cap: s.supervisor_discount_cap || '20', supervisor_comp: s.supervisor_comp || 'true', cancel_grace_seconds: s.cancel_grace_seconds || '120', require_open_shift: s.require_open_shift || 'false',
  bill_charges: s.bill_charges || '[]',
});

/**
 * Keyboard-safe numeric field: HTML min/max only affect the spinner, so a typed "1000000" must be clamped here.
 * Returns the text to store, or null to ignore the keystroke (not a number).
 */
export function clampField(raw: string, min: number, max: number): string | null {
  if (raw === '') return '';
  const n = Number.parseFloat(raw);
  return Number.isNaN(n) ? null : String(clamp(n, min, max));
}

const inRange = (raw: string, min: number, max: number): boolean => { const n = Number(raw); return raw.trim() !== '' && Number.isFinite(n) && n >= min && n <= max; };

/** Mirrors the server's rules for the bill details, so a bad value is explained before it is sent. */
const UPI_ID = /^[a-z0-9._-]{2,64}@[a-z0-9]{2,32}$/i;
const MAX_HANDLES = 4;
const handleLines = (text: string): string[] => text.split('\n').map(l => l.trim()).filter(l => l !== '');
function isHttps(link: string): boolean {
  try { return new URL(link).protocol === 'https:' && !/\s/.test(link); } catch { return false; }
}
function billDetailsProblem(f: FormShape): string | null {
  if (f.upi_id.trim() !== '' && !UPI_ID.test(f.upi_id.trim())) return 'The UPI ID looks like name@bank.';
  if (f.review_url.trim() !== '' && !isHttps(f.review_url.trim())) return 'The review link must be a full https:// link.';
  if (handleLines(f.social_handles).length > MAX_HANDLES) return `Give at most ${MAX_HANDLES} social handles, one per line.`;
  if (f.fssai.trim() !== '' && !/^\d{14}$/.test(f.fssai.trim())) return 'The FSSAI number is 14 digits.';
  if (f.offer_days.trim() !== '' && !inRange(f.offer_days, 1, 365)) return 'The offer is valid for 1 to 365 days.';
  return null;
}

const approvalProblem = (f: FormShape): string | null => {
  if (!/^\d{1,3}$/.test(f.supervisor_discount_cap.trim()) || Number(f.supervisor_discount_cap) > 100) return 'The most a supervisor may discount is a whole percent from 0 to 100.';
  if (!/^\d{1,4}$/.test(f.cancel_grace_seconds.trim()) || Number(f.cancel_grace_seconds) > 3600) return 'The time a waiter may cancel freely is a whole number of seconds from 0 to 3600.';
  return null;
};

const countsProblem = (f: FormShape): string | null =>
  (/^([01]\d|2[0-3]):[0-5]\d$/.test(f.counts_reset_time) ? null : 'Choose the time the day starts.');

const reportProblem = (f: FormShape): string | null => {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(f.report_email_time)) return 'Choose the time of day for the daily report.';
  if (f.report_email_to.trim() !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.report_email_to.trim())) return 'The report email address is not valid.';
  return null;
};

/** null when the form may be saved, else the message to show. */
export function validateSettings(f: FormShape): string | null {
  if (!inRange(f.tax_percent, LIMITS.taxMin, LIMITS.taxMax)) return `Tax % must be between ${LIMITS.taxMin} and ${LIMITS.taxMax}.`;
  if (!inRange(f.kitchen_overdue_mins, LIMITS.overdueMin, LIMITS.overdueMax)) return `Kitchen overdue minutes must be between ${LIMITS.overdueMin} and ${LIMITS.overdueMax}.`;
  if (!isHexColor(f.brand_color)) return 'Brand colour must look like #f97316.';
  if (f.gstin.trim() !== '' && f.gstin.trim().length !== LIMITS.gstin) return `GSTIN must be exactly ${LIMITS.gstin} characters (or leave it empty).`;
  if (f.currency_symbol.trim() === '') return 'Enter a currency symbol.';
  return billDetailsProblem(f) ?? reportProblem(f) ?? countsProblem(f) ?? approvalProblem(f) ?? chargesProblem(parseCharges(f.bill_charges));
}

/** Mirror of the server's logo rules (JPG, PNG, WEBP or GIF, at most 2 MB), so a bad file is refused before any upload. */
const LOGO_MAX_BYTES = 2 * 1024 * 1024;
const LOGO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const LOGO_EXT = /\.(jpe?g|png|webp|gif)$/i;
export function logoProblem(file: Pick<File, 'name' | 'type' | 'size'>): string | null {
  if (!LOGO_TYPES.includes(file.type) || !LOGO_EXT.test(file.name)) return 'The logo must be a JPG, PNG, WEBP or GIF picture.';
  if (file.size > LOGO_MAX_BYTES) return 'The logo is larger than 2 MB.';
  return null;
}

export const toPatch = (f: FormShape): SettingsPatch => ({
  restaurant_name: f.restaurant_name.trim(), address: f.address.trim(), phone: f.phone.trim(), bill_footer: f.bill_footer.trim(),
  tax_percent: f.tax_percent.trim(), currency_symbol: f.currency_symbol.trim(), kitchen_overdue_mins: f.kitchen_overdue_mins.trim(),
  brand_color: f.brand_color.trim(), gstin: f.gstin.trim().toUpperCase(), legal_name: f.legal_name.trim(), state_name: f.state_name,
  sac_code: f.sac_code.trim(), b2b_enabled: f.b2b_enabled,
  upi_id: f.upi_id.trim(), upi_name: f.upi_name.trim(), review_url: f.review_url.trim(), social_handles: handleLines(f.social_handles).join('\n'),
  offer_text: f.offer_text.trim(), offer_days: f.offer_days.trim(), fssai: f.fssai.trim(),
  report_email_enabled: f.report_email_enabled, report_email_time: f.report_email_time, report_email_to: f.report_email_to.trim(),
  kitchen_output: f.kitchen_output, kot_paper_mm: f.kot_paper_mm,
  counts_auto_reset: f.counts_auto_reset, counts_reset_time: f.counts_reset_time,
  day_start_min: f.day_start_min, round_off: f.round_off,
  supervisor_discount_cap: f.supervisor_discount_cap.trim(), supervisor_comp: f.supervisor_comp, cancel_grace_seconds: f.cancel_grace_seconds.trim(), require_open_shift: f.require_open_shift,
  bill_charges: stringifyCharges(parseCharges(f.bill_charges)),
});
