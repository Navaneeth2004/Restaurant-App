import { fireEvent, render, screen } from '@testing-library/react';
import { listRestaurants, listSubscriptions } from 'api/platform/root.api';
import ComposeModal from './ComposeModal';

jest.mock('api/platform/root.api', () => ({ listRestaurants: jest.fn(), listSubscriptions: jest.fn() }));
beforeEach(() => { (listRestaurants as jest.Mock).mockResolvedValue([]); (listSubscriptions as jest.Mock).mockResolvedValue([]); });

const open = () => { const onSend = jest.fn(); render(<ComposeModal busy={false} onSend={onSend} onClose={jest.fn()} />); return onSend; };

test('an update goes to everyone by default and nothing is sent without a title and message', () => {
  const onSend = open();
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(screen.getByRole('alert')).toHaveTextContent(/title/);
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'New release' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(screen.getByRole('alert')).toHaveTextContent(/message/);
  expect(onSend).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Faster bills' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(onSend).toHaveBeenCalledWith({ kind: 'update', title: 'New release', body: 'Faster bills', popup: false, audience: { type: 'all' } });
});

test('a poll shows option fields, needs two, and sends them', () => {
  const onSend = open();
  fireEvent.click(screen.getByRole('radio', { name: 'Poll' }));
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Which day?' } });
  fireEvent.change(screen.getByLabelText('Option 1'), { target: { value: 'Mon' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(screen.getByRole('alert')).toHaveTextContent(/2 to 6/);
  fireEvent.change(screen.getByLabelText('Option 2'), { target: { value: 'Fri' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(onSend).toHaveBeenCalledWith(expect.objectContaining({ kind: 'poll', options: ['Mon', 'Fri'], audience: { type: 'all' } }));
});

test('choosing restaurants requires picking at least one', () => {
  const onSend = open();
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Hi' } });
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Hello' } });
  fireEvent.click(screen.getByRole('radio', { name: 'Restaurants' }));
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(screen.getByRole('alert')).toHaveTextContent(/who/i);
  expect(onSend).not.toHaveBeenCalled();
});
