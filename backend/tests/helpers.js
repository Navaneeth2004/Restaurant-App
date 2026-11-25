'use strict';
/** Test helper (not a suite): a new restaurant made through the root console, its owner's device linked and the admin PIN entered. */
const PASSWORD = 'ownerpass99';

/** @param n two digits, unique per call (they make the email and phone). @returns { id, A, email, login } */
async function makeRestaurant(t, R, n, pin = '2468', plan = 'trial') {
  const email = `owner${n}@test.example`;
  const made = await R.post('/api/root/restaurants', {
    restaurant_name: `Shop ${n}`, owner_email: email, owner_phone: `90000000${n}`, owner_password: PASSWORD, admin_pin: pin, plan,
  });
  if (made.status !== 201) throw new Error(`could not create test restaurant ${n}: ${JSON.stringify(made.data)}`);
  const A = new t.Client(t.base);
  await A.post('/api/auth/owner/login', { email, password: PASSWORD });
  const login = await A.post('/api/staff/verify', { pin });
  return { id: made.data.id, A, email, pin, login: login.data };
}

module.exports = { makeRestaurant, PASSWORD };
