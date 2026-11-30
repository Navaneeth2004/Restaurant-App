import { RegisterFields, registerProblem } from './register-form';

const ok: RegisterFields = {
  restaurant_name: 'Diner', admin_name: 'Boss', email: 'boss@gmail.com', phone: '98765 43210',
  password: 'password123', password2: 'password123', admin_pin: '4826', admin_pin2: '4826',
};

test('a complete form passes', () => expect(registerProblem(ok)).toBeNull());
test('an empty form is stopped on the first missing field', () => {
  expect(registerProblem({ ...ok, restaurant_name: '', admin_name: '', email: '', phone: '', password: '', password2: '', admin_pin: '', admin_pin2: '' })).toMatch(/restaurant name/);
});
test('each rule has its own message', () => {
  expect(registerProblem({ ...ok, admin_name: ' ' })).toMatch(/your name/);
  expect(registerProblem({ ...ok, email: 'boss@gmail' })).toMatch(/email/);
  expect(registerProblem({ ...ok, phone: '123' })).toMatch(/phone/);
  expect(registerProblem({ ...ok, password: 'short', password2: 'short' })).toMatch(/8 characters/);
  expect(registerProblem({ ...ok, password2: 'different1' })).toMatch(/Passwords/);
  expect(registerProblem({ ...ok, admin_pin: '12', admin_pin2: '12' })).toMatch(/PIN needs/);
  expect(registerProblem({ ...ok, admin_pin2: '4827' })).toMatch(/PINs do not match/);
});
