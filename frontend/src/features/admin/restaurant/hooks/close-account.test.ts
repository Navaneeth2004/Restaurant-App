import { closeProblem } from './close-account';

test('the owner password, an admin PIN and the emailed code are all needed before anything is sent', () => {
  expect(closeProblem('', '4826', '123456')).toMatch(/password/);
  expect(closeProblem('secret', '', '123456')).toMatch(/PIN/);
  expect(closeProblem('secret', '12', '123456')).toMatch(/PIN/);
  expect(closeProblem('secret', '4826', '')).toMatch(/code/);
  expect(closeProblem('secret', '4826', '123')).toMatch(/code/);
  expect(closeProblem('secret', '4826', '123456')).toBeNull();
});
