#!/bin/sh
# One-time patch of the existing test suites for email login. Run from the backend folder:  sh tests/apply-email-login.sh
cd "$(dirname "$0")/suites" || exit 1
sed -i "s/{ phone: '9876543210', password: 'password123' }/{ email: 'owner@test.example', password: 'password123' }/g" *.js
sed -i "s/R\.post('\/api\/root\/login', { phone: '9999900000', password: \(PW\|'rootpassword1'\) })/t.rootLogin(R)/g" *.js
sed -i "s/role: 'root', now:/role: 'root', email: 'root@test.example', emailVerifiedAt: new Date().toISOString(), now:/" 15-root-console.js
sed -i "s/owner_phone: '9123456780'/owner_phone: '9123456780', owner_email: 'second@test.example'/" 15-root-console.js
echo "Test suites patched for email login."
