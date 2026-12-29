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
  /** Minutes ahead of UTC; the server files every local day by it. */
  tz_offset_min?: string;
  /** Kitchen output: 'screen', 'kot' (printed tickets) or 'both'; the paper roll in mm. */
  kitchen_output?: string;
  kot_paper_mm?: string;
}
export type SettingsPatch = Partial<Omit<Settings, 'admin_lock_config'>>;
