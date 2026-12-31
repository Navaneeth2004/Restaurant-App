export interface Settings {
  restaurant_name: string;
  address: string;
  phone: string;
  bill_footer: string;
  tax_percent: string;
  brand_color: string;
  currency_symbol: string;
  logo_url?: string;
  kitchen_overdue_mins?: string;
  gstin?: string;
  legal_name?: string;
  state_name?: string;
  sac_code?: string;
  b2b_enabled?: string;
  admin_lock_config?: string;
  /** Bill details: printed by the bill style's QR, social, offer and business blocks. */
  upi_id?: string;
  upi_name?: string;
  review_url?: string;
  social_handles?: string;
  offer_text?: string;
  offer_days?: string;
  fssai?: string;
  /** Daily closing report by email: on/off, local time of day (HH:MM), optional address (empty = the owner's). */
  /** Portion counts start the day by themselves: on/off and the local time (HH:MM). */
  counts_auto_reset?: string;
  counts_reset_time?: string;
  report_email_enabled?: string;
  report_email_time?: string;
  report_email_to?: string;
  /** When the business day starts, in minutes after midnight (0 = midnight, 240 = 04:00): a 01:00 bill then belongs to the day before. */
  day_start_min?: string;
  /** Round the bill total to the nearest rupee ('1') or half rupee ('0.5'); empty or '0' = off. */
  round_off?: string;
  /** What a supervisor may approve (the most they may discount in percent; whether they may make a bill complimentary) and how many seconds a waiter may cancel an order alone. */
  supervisor_discount_cap?: string; supervisor_comp?: string; cancel_grace_seconds?: string; require_open_shift?: string;
  /** Leak Guard: which bill events alert the owner at once ('true'/'false'), and from what amount ('' = never). */
  leak_alerts?: string; leak_email?: string; leak_cancel?: string; leak_comp?: string; leak_delete?: string; leak_credit?: string; leak_edit?: string; leak_late?: string;
  leak_discount_amount?: string; leak_short_amount?: string; leak_shift_diff?: string;
  /** The restaurant's own bill charges (packing, service, delivery), as JSON: [{ label, type: 'percent'|'fixed', value, applies: 'all'|'dine_in'|'parcel' }]. */
  bill_charges?: string;
  /** Minutes ahead of UTC; the server files every local day by it. */
  tz_offset_min?: string;
  /** Kitchen output: 'screen', 'kot' (printed tickets) or 'both'; the paper roll in mm. */
  kitchen_output?: string;
  kot_paper_mm?: string;
}
export type SettingsPatch = Partial<Omit<Settings, 'admin_lock_config'>>;
