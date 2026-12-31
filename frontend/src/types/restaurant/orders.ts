export interface OrderItem {
  id?: number; order_id?: string; menu_item_id: number; name: string; price: number; quantity: number; note: string;
  /** The kitchen that makes it (null = the main kitchen) and when that kitchen marked it ready. */
  kitchen_id?: number | null; ready_at?: string | null;
  /** 1 = held: not started by the kitchen until fired. `fired_at` is when it was released. */
  held?: number; fired_at?: string | null;
  variant_id?: number | null;
  /** JSON list of the add-ons chosen: [{ id, name, price }]. */
  addons_json?: string | null;
  /** 'kg' for an item sold by weight (then `quantity` is the weight). */
  unit?: string | null;
}
/** One GST rate of a bill: what it sells, what the discount and charges did to it, and its tax. `mode` 'none' = outside GST. */
export interface BillSlab { key: string; rate: number; mode: 'gst' | 'none'; items: number; discount: number; charge: number; taxable: number; cgst: number; sgst: number; tax: number }
export interface BillChargeLine { key?: string; label: string; type: 'percent' | 'fixed'; value: number; amount: number }
export interface BillDiscount { type: 'percent' | 'amount'; value: number; amount?: number; reason: string; by: string; approved_by?: string }
export interface BillComp { category: string; reason: string; by: string }
/** A bill as the SERVER worked it out. The app never computes a bill itself. */
export interface BillSummary {
  subtotal: number; discount: number; discount_info: BillDiscount | null; charges: number; charge_lines: BillChargeLine[];
  taxable: number; non_gst: number; tax: number; total: number; slabs: BillSlab[]; comp: BillComp | null; waived?: number;
  /** What rounding added (+) or took off (−) to reach `total`; 0 or missing when the restaurant does not round. */
  round_off?: number;
  /** Added to a closed visit in History: what credit notes have refunded of it so far, tax included. */
  credited?: number;
}
export interface BillQuote extends BillSummary { charges_waived: boolean }
export type OrderStatus = 'active' | 'delivered' | 'billed_direct' | 'closed';
export type OrderType = 'dine_in' | 'parcel';
export interface SplitPayment { method: string; amount: number }

export interface Order {
  id: string; table_id: string; session_id?: string | null; status: OrderStatus;
  created_at: string; delivered_at: string | null; total: number; items: OrderItem[];
  /** Who took the order and who closed the bill (names; null on orders from before this was recorded). */
  created_by?: string | null; closed_by?: string | null;
  payment_method?: string | null;
  payment_details?: SplitPayment[] | { received: number; change: number } | string | null;
  change_amount?: number; amount_paid?: number | null; order_type?: OrderType | null;
  customer_name?: string | null; customer_phone?: string | null; customer_gstin?: string | null;
  edited_at?: string | null;
  /** Tax rate in force when the visit was closed (null on legacy rows). */
  tax_percent_snapshot?: number | null;
  invoice_no?: number | null;
  closed_at?: string | null;
  /** 1 = paid, but the kitchen has not handed the food over yet (parcels), so it stays on the kitchen screen. */
  kitchen_pending?: number;
  /** JSON { reason, sale_date } on a bill that was added afterwards with "Add missed bill". */
  late_note?: string | null;
  /** On the first round of a visit: the visit's bill, worked out by the server. */
  bill?: BillSummary;
}
export interface NewOrderItem {
  menu_item_id: number; name: string; price: number; quantity: number; note: string; kitchen_id?: number | null;
  /** true = hold this line: the kitchen does not start it until the waiter fires it (the main course after the starter). */
  hold?: boolean;
  /** The portion and add-ons chosen. `price` is then the portion's price plus the add-ons (the server checks it). */
  variant_id?: number | null; addon_ids?: number[];
  /** What the cart shows for the add-ons (the server reads `addon_ids`). */
  addon_names?: string[];
  /** 'kg' for an item sold by weight: `quantity` is then the weight. */
  unit?: string | null;
  /** Share of one portion's stock the line uses (half = 0.5); only the cart reads it, to stop a counted item running out. */
  portion_factor?: number;
}
export type CompCategory = 'owner' | 'staff_meal' | 'guest_recovery' | 'promotion' | 'other';
/** The admin's change to an open bill (admin PIN and a reason): a discount, waiving the charges, or making it complimentary. `null` removes one. */
export interface BillAdjustInput {
  pin: string; reason: string;
  discount?: { type: 'percent' | 'amount'; value: number } | null;
  waive_charges?: boolean; complimentary?: { category: CompCategory } | null;
  /** Which charges apply (dine-in or parcel): the type chosen on the bill, which may not be saved yet. */
  order_type?: OrderType;
}
export interface PaymentInput {
  payment_method: string; payment_details?: SplitPayment[] | { received: number; change: number } | null;
  change_amount?: number; customer_name?: string; customer_phone?: string; customer_gstin?: string;
  amount_paid?: number; order_type?: OrderType;
  /** Only for a bill put on a customer's account: who owes it, and the approver's PIN. */
  customer_id?: number; pin?: string;
  /** The rounds the bill was built from: the server refuses to close if another round was added meanwhile. */
  order_ids?: string[];
  /** Only for a payment taken offline: the total the guest was shown (the server refuses if the bill is worth something else by now) and when they paid. */
  expect_total?: number; offline_at?: string;
}
/** A bill's date never changes, so an edit carries the same fields as a payment. */
export type PaymentEditInput = PaymentInput;
/** The admin's approval for a cancel after the bill was printed. */
export interface CancelApproval { pin: string; reason: string }
/** What the server answers when a bill is printed: `duplicate` is true for a closed bill printed again. */
export interface BillMark { copy: number; duplicate: boolean }
export type BillEventKind = 'print' | 'reprint' | 'edit' | 'delete' | 'late_entry' | 'cancel' | 'cancel_after_print' | 'short_paid' | 'discount' | 'charges_waived' | 'complimentary' | 'offline_close' | 'credit_note' | 'split' | 'on_account';
/** One line of the permanent bill log. `detail` holds the figures (before/after, totals, items). */
/** One bill of a split: which items (and how many) go on it, and how it is paid. */
export interface SplitPartInput { lines: ReadonlyArray<{ item_id: number; quantity: number }>; payment_method: string; customer_id?: number }
/** The bills a split made, each closed with its own invoice number. */
/** `bill` and `orders` are the closed bill with its items: what the app needs to print it straight away. */
export interface SplitResult { parts: ReadonlyArray<{ order_id: string; invoice_no: number | null; total: number; payment_method: string; bill: BillSummary; orders: Order[] }> }
export interface BillEvent {
  id: number; at: string; kind: BillEventKind; table_id: string | null; table_label: string | null; invoice_no: number | null;
  by_name: string | null; approved_by: string | null; reason: string | null; detail: Record<string, unknown> | null;
}
export interface LateBillInput {
  /** A parcel needs none: it gets the next parcel number. */
  table_id?: string; items: { menu_item_id: number; quantity: number }[]; payment_method: string; order_type: OrderType;
  payment_details?: { method: string; amount: number }[];
  customer_name?: string; customer_phone?: string; customer_gstin?: string; amount_paid?: number;
  reason: string; sale_date?: string; pin: string;
}
export interface LateBillResult { id: string; invoice_no: number; total: number }
export interface DeletedRecord {
  id: number; deleted_at: string; deleted_by: string | null; table_id: string; table_label: string | null;
  visit_at: string | null; order_count: number; subtotal: number; bill_total: number; amount_paid: number | null;
  payment_method: string | null; order_type: string | null; customer_name: string | null;
  customer_phone: string | null; customer_gstin: string | null; was_edited: number; edited_at: string | null;
  /** `addons` are the add-ons chosen; `unit` is 'kg' (or similar) for an item sold by weight, where `quantity` is the weight. */
  items: { name: string; price: number; quantity: number; note: string; addons?: { name: string; price: number }[]; unit?: string | null }[];
  /** Why it was deleted (typed by the admin). Empty on records deleted before reasons were asked. */
  reason?: string | null;
  invoice_no?: number | null;
}
