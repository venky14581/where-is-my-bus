# 07 · Office dashboard

[Verification summary](README.md) · [Module specification](../modules/module-07-office-dashboard.md)

## Office monitoring

Ran dashboard lint, TypeScript compilation and production build. Tests covered route editing, live states, map path decoding and CSV export.

## Firebase checks passed

Office-only account creation, PIN replacement and changes to driver assignment were exercised with Firebase emulators.

[View the emulator job](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775966)

## Additional checks

The office dashboard is a web client. Its production build and automated checks passed. Browser usability still requires a manual check.

## Findings and fixes

Added shortcuts to focus on buses with stale or offline tracking. The build succeeded with a bundle-size warning. The warning remains a performance follow-up.

## Field verification

Open the dashboard as office staff. Check the interruption list, map focus and recovery after fresh GPS data. Measure first load on the campus network.

## Evidence

- [dashboard/src/pages/LiveMapPage.tsx](../../dashboard/src/pages/LiveMapPage.tsx)
- [dashboard/src/lib/lib.test.ts](../../dashboard/src/lib/lib.test.ts)
- [dashboard/src/lib/csv.test.ts](../../dashboard/src/lib/csv.test.ts)
- [tests/e2e/m07-office.test.js](../../tests/e2e/m07-office.test.js)
