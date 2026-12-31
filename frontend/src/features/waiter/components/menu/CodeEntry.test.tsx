import { fireEvent, render, screen } from '@testing-library/react';
import type { MenuItem } from 'types/restaurant/catalog';
import CodeEntry from './CodeEntry';

const item = (id: number, name: string, short_code: string | null, available = 1): MenuItem => ({ id, name, price: 100, category_id: 1, category_name: 'Mains', available, short_code }) as MenuItem;
const items = [item(1, 'Veg Biryani', 'V12'), item(2, 'Lassi', null), item(3, 'Old Soup', 'S1', 0)];
const type = (code: string) => { const box = screen.getByLabelText('Item code'); fireEvent.change(box, { target: { value: code } }); fireEvent.keyDown(box, { key: 'Enter' }); };

test('a typed code adds that item, whatever the letter case', () => {
  const onFound = jest.fn();
  render(<CodeEntry items={items} canOrder onFound={onFound} onMiss={jest.fn()} />);
  type('v12');
  expect(onFound).toHaveBeenCalledWith(items[0]);
});

test('an unknown code, an unavailable item or no table says why and adds nothing', () => {
  const onFound = jest.fn(); const onMiss = jest.fn();
  const { rerender } = render(<CodeEntry items={items} canOrder onFound={onFound} onMiss={onMiss} />);
  type('zz');
  expect(onMiss).toHaveBeenLastCalledWith('No item has the code ZZ');
  type('s1');
  expect(onMiss).toHaveBeenLastCalledWith('Old Soup is not available');
  rerender(<CodeEntry items={items} canOrder={false} onFound={onFound} onMiss={onMiss} />);
  type('v12');
  expect(onMiss).toHaveBeenLastCalledWith('Select a table or parcel slot first');
  expect(onFound).not.toHaveBeenCalled();
});

test('nothing is shown while no item has a code', () => {
  render(<CodeEntry items={[items[1]]} canOrder onFound={jest.fn()} onMiss={jest.fn()} />);
  expect(screen.queryByLabelText('Item code')).toBeNull();
});
