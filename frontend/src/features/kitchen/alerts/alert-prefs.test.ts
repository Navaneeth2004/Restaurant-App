import { ALL_ON, loadAlertPrefs, saveAlertPrefs } from './alert-prefs';

beforeEach(() => localStorage.clear());

test('a screen that never chose shows every alert', () => {
  expect(loadAlertPrefs()).toEqual(ALL_ON);
});

test('a choice is kept, and an alert nobody switched off stays on', () => {
  saveAlertPrefs({ ...ALL_ON, moves: false });
  expect(loadAlertPrefs()).toEqual({ ...ALL_ON, moves: false });
  localStorage.setItem('pos_kitchen_alerts', JSON.stringify({ moves: false }));
  expect(loadAlertPrefs()).toEqual({ ...ALL_ON, moves: false });
});

test('damaged storage falls back to every alert on', () => {
  localStorage.setItem('pos_kitchen_alerts', '{not json');
  expect(loadAlertPrefs()).toEqual(ALL_ON);
  localStorage.setItem('pos_kitchen_alerts', '"text"');
  expect(loadAlertPrefs()).toEqual(ALL_ON);
});
