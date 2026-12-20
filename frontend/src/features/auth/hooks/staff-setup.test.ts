import { setupProblem } from './staff-setup';

test('a name and a PIN typed twice are needed', () => {
  expect(setupProblem(' ', '4826', '4826')).toMatch(/name/);
  expect(setupProblem('Ravi', '48', '48')).toMatch(/4 to 6/);
  expect(setupProblem('Ravi', '4826', '4827')).toMatch(/do not match/);
  expect(setupProblem('Ravi', '4826', '4826')).toBeNull();
});
