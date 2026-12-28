/**
 * The link a UPI app opens from a QR code. With an amount the customer only has to confirm; without one they type it.
 * The amount is the bill total exactly as the bill shows it (already rounded by the bill's own maths), nothing is recalculated.
 */
export function upiLink(id: string, name: string, amount: number | null): string {
  const parts = [`pa=${encodeURIComponent(id).replace('%40', '@')}`];
  if (name !== '') parts.push(`pn=${encodeURIComponent(name)}`);
  if (amount !== null) parts.push(`am=${amount}`);
  parts.push('cu=INR');
  return `upi://pay?${parts.join('&')}`;
}
