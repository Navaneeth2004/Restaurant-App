export interface PaymentMethodDef { key: string; label: string }

export const PAYMENT_METHODS: ReadonlyArray<PaymentMethodDef> = [
  { key: 'cash', label: 'Cash' },
  { key: 'upi', label: 'UPI' },
  { key: 'card', label: 'Card' },
  { key: 'cheque', label: 'Cheque' },
  { key: 'split', label: 'Split' },
];
export const SPLIT_METHODS = PAYMENT_METHODS.filter(m => m.key !== 'split');
/** Put on the customer's account (khata): offered when a bill is paid, never inside a split or an edit of a paid bill. */
export const ACCOUNT_METHOD: PaymentMethodDef = { key: 'account', label: 'On account' };
/** Every method a closed bill can show, for labels in reports. */
export const METHOD_LABELS: ReadonlyArray<PaymentMethodDef> = [...PAYMENT_METHODS, ACCOUNT_METHOD];

/** A payment short of the bill by more than 5% OR more than 20 currency units needs a confirmation. */
export const SHORT_WARN_PCT = 0.05;
export const SHORT_WARN_ABS = 20;
