import { billSignature, loadQuote, saveQuote } from 'lib/offline/quote/quote-cache';
import type { BillQuote, Order } from 'types/restaurant/orders';

const order = (qty: number): Order => ({
  id: 'o1', table_id: 'T1', status: 'delivered', created_at: '2026-01-01T10:00:00Z', delivered_at: null, total: 10 * qty,
  items: [{ id: 1, menu_item_id: 5, name: 'Tea', price: 10, quantity: qty, note: '' }],
});
const quote = { total: 21 } as BillQuote;

test('a saved bill comes back for exactly the same food', async () => {
  const sig = billSignature([order(2)], 'dine_in');
  await saveQuote(sig, quote);
  expect(await loadQuote(sig)).toEqual(quote);
});

test('it is never used for different quantities, another order type or another round', async () => {
  const sig = billSignature([order(2)], 'dine_in');
  await saveQuote(sig, quote);
  expect(await loadQuote(billSignature([order(3)], 'dine_in'))).toBeUndefined();
  expect(await loadQuote(billSignature([order(2)], 'parcel'))).toBeUndefined();
  expect(await loadQuote(billSignature([order(2), { ...order(1), id: 'o2' }], 'dine_in'))).toBeUndefined();
});
