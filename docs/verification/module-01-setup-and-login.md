# 01 · Setup and login

[Verification summary](README.md) · [Module specification](../modules/module-01-setup-and-login.md)

## Driver IDs and PINs

Checked normalization of driver IDs, six-digit PIN rules, driver email mapping and office name validation. Both translation catalogs contain the same 294 message keys. Relative Dart imports resolved on disk.

## Firebase checks passed

Office sign-in returned an office profile. The office suite also created a driver and verified the replacement PIN.

[View the emulator job](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775966)

## Mobile checks passed

Driver PIN validation, student email verification, Tamil selection and role-based redirects.

[credentials](../../app/test/credentials_test.dart) · [login_flow](../../app/test/login_flow_test.dart) · [redirect](../../app/test/redirect_test.dart) · [Flutter test step](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775560)

## Findings and fixes

No mismatch found in the tested login inputs. Matching message keys do not verify translation quality.

## Field verification

Use a verified college account and a driver account on a phone. Confirm sign-out returns to the correct login screen and a reset PIN works.

## Evidence

- [functions/src/audience.test.ts](../../functions/src/audience.test.ts)
- [app/test/login_flow_test.dart](../../app/test/login_flow_test.dart)
- [tests/e2e/m01-login.test.js](../../tests/e2e/m01-login.test.js)
