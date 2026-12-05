/** A bill style is data the one bill renderer draws: look and wording only, never the figures. Validated by the server. */
export type BillPaper = '58mm' | '80mm';
export type BillFont = 'mono' | 'sans' | 'serif';
export type BillAlign = 'left' | 'center';
export type BillDivider = 'dashed' | 'solid' | 'dotted' | 'none';
export type BillHeader = 'band' | 'plain';

export interface BillLabels { item: string; qty: string; price: string; total: string; subtotal: string; tax: string; grand: string }
export interface BillStyleSpec {
  paper: BillPaper; font: BillFont; size: number; align: BillAlign; logo: boolean;
  divider: BillDivider; header: BillHeader; accent: string; labels: BillLabels;
}

/** `GET /bill-styles` (admin): a style this restaurant may look at. `locked` = visible with its price, not usable yet. */
export interface AvailableBillStyle {
  slug: string; name: string; description: string; price: number; state: 'free' | 'locked'; selected: boolean; spec: BillStyleSpec;
}
/** `GET /bill-styles/current`: the style the bills use (null = the standard bill). */
export interface CurrentBillStyle { slug: string; name: string; spec: BillStyleSpec }
