import { fireEvent, render, screen } from '@testing-library/react';
import { ALL_ON } from './alert-prefs';
import AlertBar from './AlertBar';

test('the bar starts closed and slides out to switch one alert off', () => {
  const onToggle = jest.fn();
  render(<AlertBar prefs={ALL_ON} onToggle={onToggle} screen tickets={null} />);
  expect(screen.queryByRole('switch')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Alerts/ }));
  expect(screen.getAllByRole('switch')).toHaveLength(4);
  fireEvent.click(screen.getByRole('switch', { name: 'On this screen: Table moves' }));
  expect(onToggle).toHaveBeenCalledWith('moves');
});

test('the closed bar says how many alerts are off', () => {
  render(<AlertBar prefs={{ ...ALL_ON, moves: false, additions: false }} onToggle={jest.fn()} screen tickets={null} />);
  expect(screen.getByRole('button', { name: /2 off/ })).toBeInTheDocument();
});

test('a kitchen that prints also lists its tickets, and only prints when it does not use the screen', () => {
  const toggle = jest.fn();
  render(<AlertBar prefs={ALL_ON} onToggle={jest.fn()} screen={false} tickets={{ rules: { new: true, added: true, cancelled: true, moved: false }, onToggle: toggle }} />);
  expect(screen.getByRole('button', { name: /1 off/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Alerts/ }));
  expect(screen.getAllByRole('switch')).toHaveLength(4);
  expect(screen.queryByText('On this screen')).toBeNull();
  fireEvent.click(screen.getByRole('switch', { name: 'Printed tickets: Table changes' }));
  expect(toggle).toHaveBeenCalledWith('moved');
});
