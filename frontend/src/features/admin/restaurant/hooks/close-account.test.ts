import { closeProblem } from './close-account';

test('both the owner password and an admin PIN are needed before anything is sent', () => {
  expect(closeProblem('', '4826')).toMatch(/password/);
  expect(closeProblem('secret', '')).toMatch(/PIN/);
  expect(closeProblem('secret', '12')).toMatch(/PIN/);
  expect(closeProblem('secret', '4826')).toBeNull();
});
