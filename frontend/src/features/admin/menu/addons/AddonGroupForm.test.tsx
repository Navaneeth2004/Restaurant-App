import { fireEvent, render, screen } from '@testing-library/react';
import AddonGroupForm from './AddonGroupForm';

test('a group needs a name and every choice a name; a required group needs a choice', () => {
  const onSave = jest.fn();
  render(<AddonGroupForm sym="₹" busy={false} onSave={onSave} onCancel={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Save group' }));
  expect(screen.getByRole('alert')).toHaveTextContent('needs a name');
  fireEvent.change(screen.getByLabelText('Group name'), { target: { value: 'Spice' } });
  fireEvent.click(screen.getByRole('switch', { name: 'One must be chosen' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save group' }));
  expect(screen.getByRole('alert')).toHaveTextContent('at least one choice');
  fireEvent.click(screen.getByRole('button', { name: '+ Choice' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save group' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Every choice needs a name');
  expect(onSave).not.toHaveBeenCalled();
});

test('the group is saved with its rule and choices, prices as numbers', () => {
  const onSave = jest.fn();
  render(<AddonGroupForm sym="₹" busy={false} onSave={onSave} onCancel={jest.fn()} />);
  fireEvent.change(screen.getByLabelText('Group name'), { target: { value: ' Extras ' } });
  fireEvent.click(screen.getByRole('button', { name: '+ Choice' }));
  fireEvent.change(screen.getByLabelText('Choice 1 name'), { target: { value: 'Egg' } });
  fireEvent.change(screen.getByLabelText('Choice 1 price'), { target: { value: '10' } });
  fireEvent.click(screen.getByRole('button', { name: '+ Choice' }));
  fireEvent.change(screen.getByLabelText('Choice 2 name'), { target: { value: 'Water' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save group' }));
  expect(onSave).toHaveBeenCalledWith({
    name: 'Extras', required: false, multiple: true,
    addons: [{ id: undefined, name: 'Egg', price: 10, available: true }, { id: undefined, name: 'Water', price: 0, available: true }],
  });
});
