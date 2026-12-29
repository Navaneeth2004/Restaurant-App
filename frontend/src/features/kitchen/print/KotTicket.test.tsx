import { render, screen } from '@testing-library/react';
import KotTicket from './KotTicket';
import { sampleTicket, ticketNote } from './ticket-text';

test('a new-order ticket shows the table, each item with its quantity and note', () => {
  render(<KotTicket ticket={sampleTicket('new')} paper="58" />);
  expect(screen.getByText('NEW ORDER')).toBeInTheDocument();
  expect(screen.getByText('Table 4')).toBeInTheDocument();
  expect(screen.getByText('Chicken Biryani')).toBeInTheDocument();
  expect(screen.getByText('2 x')).toBeInTheDocument();
  expect(screen.getByText('** less spicy')).toBeInTheDocument();
  expect(screen.queryByText(/DUPLICATE/)).toBeNull();
});

test('a parcel ticket says PARCEL and a reprint says DUPLICATE', () => {
  render(<KotTicket ticket={{ ...sampleTicket('new'), table: 'P4', parcel: true }} paper="80" duplicate />);
  expect(screen.getByText('PARCEL P4')).toBeInTheDocument();
  expect(screen.getByText('*** DUPLICATE ***')).toBeInTheDocument();
});

test('cancelled and table-change tickets say what happened', () => {
  expect(ticketNote(sampleTicket('cancelled'))).toBe('STOP MAKING THESE');
  expect(ticketNote(sampleTicket('moved'))).toBe('MOVED: Table 2 > Table 6');
  expect(ticketNote({ ...sampleTicket('moved'), mode: 'merge' })).toBe('MERGED: Table 2 > Table 6');
  expect(ticketNote(sampleTicket('new'))).toBe('');
});
