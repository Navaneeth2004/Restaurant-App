import { render, screen } from '@testing-library/react';
import type { Analytics } from 'types/restaurant/inventory-analytics';
import Overview from './Overview';

const data: Analytics = {
  period: { from: '2026-12-01', to: '2026-12-29' }, currency: '₹',
  summary: { ingredients: 2, stock_value: 1200, purchases_value: 5000, wastage_value: 600, wastage_pct: 12, used_value: 900, low_count: 1, out_count: 1, sales: 20000, items_sold: 80, bills: 40 },
  attention: [{ level: 'bad', kind: 'out', text: 'Rice is out of stock' }, { level: 'warn', kind: 'waste', text: 'Wastage is 12% of what you bought in this period' }],
  stock: [], purchases: { total_value: 5000, unpriced: 0, by_ingredient: [], by_supplier: [], daily: [], price_changes: [] },
  wastage: { total_value: 600, pct_of_purchases: 12, by_ingredient: [{ id: 1, name: 'Chicken', unit: 'kg', quantity: 3, value: 600, events: 2 }], by_reason: [], by_person: [], daily: [] },
  usage: [{ id: 2, name: 'Rice', unit: 'kg', stock: 0, used: 5, used_value: 300, per_day: 1, days_left: 0, last_counted: null, reorder: true }],
  stocktakes: [], recipes: { available: false },
  sold: { summary: { sales: 20000, bills: 40, items_sold: 80, avg_bill: 500 }, items: [{ name: 'Biryani', qty_sold: 50, revenue: 12000, share: 60 }], daily: [], counted_days: [], counted_items: [{ name: 'Alfaham', days: 3, sold: 40, started: 60, days_sold_out: 1, leftover: 20, leftover_value: 2000, avg_sold: 13 }], currency: '₹' },
};

test('the overview shows the key numbers, what needs attention, and the top few lists', () => {
  render(<Overview a={data} onTab={jest.fn()} recipesOn />);
  expect(screen.getByText('Rice is out of stock')).toBeInTheDocument();
  expect(screen.getByText('Wastage is 12% of what you bought in this period')).toBeInTheDocument();
  expect(screen.getByText('Alfaham')).toBeInTheDocument();
  expect(screen.queryByText('Best sellers')).not.toBeInTheDocument();
  expect(screen.getAllByText('Chicken').length).toBeGreaterThan(0);
  expect(screen.getByText(/Recipes are not switched on/i)).toBeInTheDocument();
});
