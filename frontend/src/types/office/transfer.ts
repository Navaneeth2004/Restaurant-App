/** Root console: export everything to a file and import it on another server. */
export interface ExportOptions { password: string; passphrase: string; tenants: boolean; tickets: boolean; audit: boolean }

export interface Counted { added: number; skipped: number }
export interface ImportResult {
  subscriptions: Counted; switches: Counted; owners: Counted;
  bill_styles: Counted; bill_style_rules: Counted; bill_assets: Counted;
  restaurants: Counted & { data_restored: number };
  tickets: Counted; audit: Counted;
  /** Restaurants imported without their data get a fresh database: these PINs are shown once. */
  new_admin_pins: { restaurant: string; admin_pin: string }[];
  errors: string[];
}

/** `add` rows would be created, `skip` rows already exist here and are kept untouched. */
export interface PreviewCount { in_file: number; add: number; skip: number }
export type PreviewStatus = 'new' | 'exists' | 'invalid';
export interface ImportPreview {
  created_at: string | null;
  includes: { tenants: boolean; tickets: boolean; audit: boolean };
  subscriptions: PreviewCount; switches: PreviewCount; owners: PreviewCount;
  bill_styles: PreviewCount; bill_style_rules: PreviewCount; bill_assets: PreviewCount;
  restaurants: PreviewCount; tickets: PreviewCount; audit: PreviewCount;
  restaurant_list: { id: string; name: string; status: PreviewStatus; with_data: boolean }[];
}
