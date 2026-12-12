/** A bill style is data the one bill renderer draws: a stack of blocks. Look, order and wording only, never the figures. Validated by the server. */
export type BillPaper = '58mm' | '80mm';
export type BillFont = 'mono' | 'sans' | 'serif' | 'rounded' | 'condensed' | 'elegant' | 'display' | 'hand';
export type Align = 'left' | 'center' | 'right';
/** Where a block shows: on screen and paper, on screen only, or on thermal paper only. */
export type PrintOn = 'both' | 'screen' | 'thermal';

interface Common { id: string; print: PrintOn; align: Align; pad: number; bg: string }
export interface LogoBlock extends Common { type: 'logo'; size: number }
export interface TextBlock extends Common { type: 'text'; text: string; size: number; bold: boolean; italic: boolean; caps: boolean; color: string }
export interface RestaurantBlock extends Common { type: 'restaurant'; nameSize: number; showAddress: boolean; showPhone: boolean; color: string }
export interface MetaBlock extends Common {
  type: 'meta'; layout: 'row' | 'stack'; size: number; showTable: boolean; showDate: boolean; showTime: boolean; showInvoice: boolean; showCustomer: boolean;
}
export interface ItemsBlock extends Common {
  type: 'items'; look: 'plain' | 'dotted' | 'striped' | 'boxed'; size: number; showNotes: boolean;
  labels: { item: string; qty: string; price: string; total: string };
}
export interface TotalsBlock extends Common {
  type: 'totals'; look: 'boxed' | 'plain' | 'big'; size: number; labels: { subtotal: string; tax: string; grand: string };
}
export interface ImageBlock extends Common { type: 'image'; asset: string; width: number; radius: number }
export interface DividerBlock extends Common { type: 'divider'; line: 'dashed' | 'solid' | 'dotted' | 'double'; thickness: number; color: string }
export interface SpacerBlock extends Common { type: 'spacer'; height: number }
export type BillBlock = LogoBlock | TextBlock | RestaurantBlock | MetaBlock | ItemsBlock | TotalsBlock | ImageBlock | DividerBlock | SpacerBlock;
export type BlockType = BillBlock['type'];

export interface BillPage { font: BillFont; size: number; color: string; bg: string; accent: string }
export interface BillStyleSpec { v: 2; paper: BillPaper; page: BillPage; blocks: BillBlock[] }

/** `GET /bill-styles` (admin): a style this restaurant may look at. `locked` = visible with its price, not usable yet. */
export interface AvailableBillStyle {
  slug: string; name: string; description: string; price: number; state: 'free' | 'locked'; selected: boolean; spec: BillStyleSpec;
}
/** `GET /bill-styles/current`: the style the bills use (null = the standard bill). */
export interface CurrentBillStyle { slug: string; name: string; spec: BillStyleSpec }