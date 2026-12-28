/** A bill style is data the one bill renderer draws: a stack of blocks. Look, order and wording only, never the figures. Validated by the server. */
export type BillPaper = '58mm' | '80mm';
export type BillFont = 'mono' | 'sans' | 'serif' | 'rounded' | 'condensed' | 'elegant' | 'display' | 'hand'
  | 'plex-mono' | 'roboto-condensed' | 'noto-sans' | 'noto-serif' | 'oswald' | 'montserrat' | 'bitter';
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
/** Blocks that print what the restaurant entered under Bill details (the style only decides how they look). */
export interface UpiBlock extends Common { type: 'upi'; size: number; caption: string }
export interface ReviewBlock extends Common { type: 'review'; size: number; caption: string }
export interface SocialBlock extends Common { type: 'social'; size: number; bold: boolean; caption: string }
export interface OfferBlock extends Common { type: 'offer'; size: number; title: string; boxed: boolean }
export interface BusinessBlock extends Common { type: 'business'; size: number; showGstin: boolean; showLegalName: boolean; showFssai: boolean }
export interface TokenBlock extends Common { type: 'token'; size: number; label: string }
export type DetailBlock = UpiBlock | ReviewBlock | SocialBlock | OfferBlock | BusinessBlock | TokenBlock;
export type BillBlock = LogoBlock | TextBlock | RestaurantBlock | MetaBlock | ItemsBlock | TotalsBlock | ImageBlock | DividerBlock | SpacerBlock | DetailBlock;
export type BlockType = BillBlock['type'];

export interface BillPage { font: BillFont; size: number; color: string; bg: string; accent: string }
export interface BillStyleSpec { v: 2; paper: BillPaper; page: BillPage; blocks: BillBlock[] }

/** `GET /bill-styles` (admin): a style this restaurant may look at. `locked` = visible with its price, not usable yet. */
export interface AvailableBillStyle {
  slug: string; name: string; description: string; price: number; state: 'free' | 'locked'; selected: boolean; spec: BillStyleSpec;
}
/** `GET /bill-styles/current`: the style the bills use (null = the standard bill). */
/** What the admin picked: for dine-in bills (and parcels too, until they have their own) and for parcel bills ('' = same, '_standard' = standard bill). */
export interface BillStyleChoice { main: string; parcel: string }
export interface CurrentBillStyle { slug: string; name: string; spec: BillStyleSpec }