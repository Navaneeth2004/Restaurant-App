/** Root console: export everything to a file and import it on another server. */
export interface ExportOptions { password: string; passphrase: string; tenants: boolean; tickets: boolean; audit: boolean }

export interface Counted { added: number; skipped: number }
export interface ImportResult {
  subscriptions: Counted; switches: Counted; owners: Counted;
  restaurants: Counted & { data_restored: number };
  tickets: Counted; audit: Counted;
  /** Restaurants imported without their data get a fresh database: these PINs are shown once. */
  new_admin_pins: { restaurant: string; admin_pin: string }[];
  errors: string[];
}
