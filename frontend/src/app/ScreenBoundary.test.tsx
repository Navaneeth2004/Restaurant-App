import { fireEvent, render, screen } from '@testing-library/react';
import ScreenBoundary from './ScreenBoundary';

let broken = true;
function Screen() { if (broken) throw new Error('chunk failed to load'); return <p>screen is fine</p>; }

beforeEach(() => { broken = true; jest.spyOn(console, 'warn').mockImplementation(() => undefined); jest.spyOn(console, 'error').mockImplementation(() => undefined); });
afterEach(() => jest.restoreAllMocks());

test('a screen that fails shows a message, not a blank app', () => {
  render(<ScreenBoundary resetKey="a"><Screen /></ScreenBoundary>);
  expect(screen.getByRole('alert')).toHaveTextContent('This screen had a problem');
});

test('"Try again" shows the screen once it can load', () => {
  render(<ScreenBoundary resetKey="a"><Screen /></ScreenBoundary>);
  broken = false;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(screen.getByText('screen is fine')).toBeInTheDocument();
});

test('opening another screen clears the error', () => {
  const { rerender } = render(<ScreenBoundary resetKey="a"><Screen /></ScreenBoundary>);
  expect(screen.getByRole('alert')).toBeInTheDocument();
  broken = false;
  rerender(<ScreenBoundary resetKey="b"><Screen /></ScreenBoundary>);
  expect(screen.getByText('screen is fine')).toBeInTheDocument();
});
