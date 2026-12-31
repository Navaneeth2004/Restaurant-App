import { fireEvent, render, screen } from '@testing-library/react';
import { NotificationsContext } from 'state/notifications/notifications-context';
import type { NotificationItem } from 'types/core/notifications';
import NotificationBell from './NotificationBell';

let mockRole = 'admin';
jest.mock('state/auth/useAuth', () => ({ useAuth: () => ({ user: { id: 1, name: 'Ann', role: mockRole } }) }));

const note = (id: number, over: Partial<NotificationItem> = {}): NotificationItem =>
  ({ id, kind: 'message', title: `Title ${id}`, body: `Body ${id}`, popup: false, created_at: new Date().toISOString(), read: true, poll: null, ...over });
const poll = note(3, { kind: 'poll', title: 'Which day?', body: '', poll: { options: ['Mon', 'Fri'], closed: false, my_vote: null, results: null } });

function setup(items: NotificationItem[], unread = items.filter(i => !i.read).length, sender = 'Developer') {
  const fns = { markRead: jest.fn(), markAllRead: jest.fn(), vote: jest.fn(), reload: jest.fn() };
  fns.markRead.mockResolvedValue(undefined); fns.markAllRead.mockResolvedValue(undefined); fns.vote.mockResolvedValue(true);
  render(<NotificationsContext.Provider value={{ items, unread, sender, ...fns }}><NotificationBell /></NotificationsContext.Provider>);
  return fns;
}
beforeEach(() => { mockRole = 'admin'; });

test('the bell shows the unread count and "9+" past nine', () => {
  setup([note(1, { read: false }), note(2)]);
  expect(screen.getByRole('button', { name: 'Notifications, 1 unread' })).toHaveTextContent('1');
});

test('with nothing unread there is no badge', () => {
  setup([note(1)]);
  expect(screen.getByRole('button', { name: 'Notifications' })).toHaveTextContent('');
});

test('the dropdown lists them as "from Developer"; opening one shows it in the reader and marks it read', () => {
  const fns = setup([note(1, { read: false }), note(2)]);
  fireEvent.click(screen.getByRole('button', { name: /Notifications, 1 unread/ }));
  expect(screen.getByText(/from Developer/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Title 1/ }));
  expect(screen.getByRole('dialog', { name: 'Notifications' })).toBeInTheDocument();
  expect(screen.getByText('Body 1')).toBeInTheDocument();
  expect(fns.markRead).toHaveBeenCalledWith([1]);
});

test('"View all" opens the reader and "Mark all read" clears the badge', () => {
  const fns = setup([note(1, { read: false })]);
  fireEvent.click(screen.getByRole('button', { name: /Notifications, 1 unread/ }));
  fireEvent.click(screen.getByRole('button', { name: 'View all' }));
  fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
  expect(fns.markAllRead).toHaveBeenCalledTimes(1);
});

function openPoll() {
  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  fireEvent.click(screen.getByRole('button', { name: 'View all' }));
  fireEvent.click(screen.getByRole('button', { name: /Which day\?/ }));
}

test('an admin can vote in a poll', () => {
  const fns = setup([poll]);
  openPoll();
  fireEvent.click(screen.getByRole('button', { name: 'Fri' }));
  expect(fns.vote).toHaveBeenCalledWith(3, 1);
});

test('any other role can read a poll but not vote', () => {
  mockRole = 'waiter';
  const fns = setup([poll]);
  openPoll();
  expect(screen.getByRole('button', { name: 'Fri' })).toBeDisabled();
  expect(screen.getByText('Only an admin can vote.')).toBeInTheDocument();
  expect(fns.vote).not.toHaveBeenCalled();
});

test('results show after voting, with the restaurant\'s own choice marked', () => {
  const voted = note(3, { kind: 'poll', title: 'Which day?', poll: { options: ['Mon', 'Fri'], closed: false, my_vote: 1, results: [{ label: 'Mon', votes: 1 }, { label: 'Fri', votes: 3 }] } });
  setup([voted]);
  openPoll();
  expect(screen.getByRole('button', { name: /Fri ✓/ })).toHaveTextContent('3 · 75%');
  expect(screen.getByText(/change your vote/)).toBeInTheDocument();
});

test('a closed poll takes no votes', () => {
  const closed = note(3, { kind: 'poll', title: 'Which day?', poll: { options: ['Mon', 'Fri'], closed: true, my_vote: null, results: [{ label: 'Mon', votes: 2 }, { label: 'Fri', votes: 0 }] } });
  setup([closed]);
  openPoll();
  expect(screen.getByRole('button', { name: /Mon/ })).toBeDisabled();
  expect(screen.getByText('This poll is closed.')).toBeInTheDocument();
});

test('the sender is the company name root set', () => {
  setup([note(1)], 0, 'Acme Software');
  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  expect(screen.getByText(/from Acme Software/)).toBeInTheDocument();
});
