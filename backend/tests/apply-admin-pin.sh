#!/bin/sh
# One-time patch of the existing test suites for the new rule "adding staff needs the admin PIN". Run from the backend folder:  sh tests/apply-admin-pin.sh
# (Safe to run twice: lines that already carry admin_pin are left alone.)
cd "$(dirname "$0")/suites" || exit 1
sed -i "/admin_pin/!s/\(X\.A\.post('\/api\/staff', { name: '[A-Za-z]*', pin: '[0-9]*', role: '[a-z]*'\) }/\1, admin_pin: X.pin }/" 21-account-closing.js 22-notifications-root.js
sed -i "/admin_pin/!s/\(A\.post('\/api\/staff', { name: '[A-Za-z]*', pin: '[0-9]*', role: '[a-z]*'\) }/\1, admin_pin: '4826' }/" 02-staff-accounts.js 15-root-console.js
echo "Test suites patched for the admin PIN."
