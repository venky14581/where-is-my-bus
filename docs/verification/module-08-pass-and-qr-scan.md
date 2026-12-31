# 08 · Pass and QR scan

[Verification summary](README.md) · [Module specification](../modules/module-08-pass-and-qr-scan.md)

## Bus passes and QR boarding

Seven backend pass tests cover rotating codes, student binding, malformed input and campus-date expiry. The dashboard validity check also passed.

## Firebase checks passed

The emulator checked pass access and one-time boarding at the nearest stop.

[View the emulator job](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775966)

## Mobile checks passed

Rotating QR display, scanner results and invalid or expired pass handling.

[pass](../../app/test/pass_test.dart) · [pass_code](../../app/test/pass_code_test.dart) · [Flutter test step](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775560)

## Findings and fixes

No failure appeared in the tested cases. Code validation alone cannot establish camera reliability or scan latency.

## Field verification

Scan a valid pass twice on a physical phone. Confirm only one boarding is recorded. Repeat with an expired pass and in poor light.

## Evidence

- [functions/src/passCode.test.ts](../../functions/src/passCode.test.ts)
- [app/test/pass_code_test.dart](../../app/test/pass_code_test.dart)
- [tests/e2e/m08-pass.test.js](../../tests/e2e/m08-pass.test.js)
