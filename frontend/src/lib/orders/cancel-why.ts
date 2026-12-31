/** Why the server wants an approval for a cancel (`why` in its answer), in words for the waiter. */
const WHY: Readonly<Record<string, string>> = {
  printed: 'The bill for this table was already printed, so a cancel changes what the guest was told to pay.',
  served: 'This order was already served.',
  ready: 'The kitchen already marked this food ready, so it has been cooked.',
  late: 'This order was placed a while ago.',
};

export const cancelWhy = (code: unknown): string =>
  (typeof code === 'string' && WHY[code]) || 'This order is past the point where a waiter may cancel it alone.';
