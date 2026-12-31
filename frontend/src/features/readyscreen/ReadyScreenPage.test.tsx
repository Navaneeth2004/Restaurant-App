import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ApiError } from 'api/errors';
import { getReadyBoard } from 'api/restaurant/kiosk.api';
import ReadyScreenPage from './ReadyScreenPage';

jest.mock('api/restaurant/kiosk.api', () => ({ getReadyBoard: jest.fn() }));
jest.mock('lib/browser/sound', () => ({ playReady: jest.fn() }));

const mockBoard = getReadyBoard as jest.Mock;
const open = () => render(
  <MemoryRouter initialEntries={['/ready/tok']}><Routes><Route path="/ready/:token" element={<ReadyScreenPage />} /></Routes></MemoryRouter>,
);

test('lists the tokens still being made apart from the ones to collect', async () => {
  mockBoard.mockResolvedValue({ restaurant_name: 'Spice Hut', preparing: ['P2'], ready: ['P1', 'P3'] });
  open();
  expect(await screen.findByText('Spice Hut')).toBeInTheDocument();
  const preparing = screen.getByRole('region', { name: 'Preparing' });
  const ready = screen.getByRole('region', { name: 'Ready' });
  expect(preparing).toHaveTextContent('P2');
  expect(ready).toHaveTextContent('P1');
  expect(ready).toHaveTextContent('P3');
});

test('says the link is not valid when the server does not know it', async () => {
  mockBoard.mockRejectedValue(new ApiError(404, 'Not found', 'not_found'));
  open();
  expect(await screen.findByText(/not valid/i)).toBeInTheDocument();
});
