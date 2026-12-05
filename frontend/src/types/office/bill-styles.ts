import type { BillStyleSpec } from 'types/core/bill-style';

/** Root console: bill styles and who gets them. A rule names a subscription (`plan:<slug>`) or a restaurant (`rest:<id>`). */
export type RuleMode = 'free' | 'hidden';
export interface StyleRule { target: string; mode: RuleMode }
export interface RootBillStyle {
  slug: string; name: string; description: string; price: number; published: boolean; spec: BillStyleSpec; rules: StyleRule[];
}
/** `global_rules` apply to every style. */
export interface BillStylesAdmin { styles: RootBillStyle[]; global_rules: StyleRule[] }
export interface BillStyleInput { name: string; description: string; price: number; published: boolean; spec: BillStyleSpec }
