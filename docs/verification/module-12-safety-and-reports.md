# 12 · Safety and reports

[Verification summary](README.md) · [Module specification](../modules/module-12-safety-and-reports.md)

## Safety and reporting

Tested trip-link lifetime, safety event fields, live alert handling, ridership, guest fares, punctuality, tracking coverage, trip replay and CSV formatting.

## Firebase checks passed

The office could acknowledge a safety alert. Other users could not read it. Loading historical trips did not generate alerts.

[View the emulator job](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775966)

## Mobile checks passed

SOS confirmation, delivery failure and monitoring logic.

[safety](../../app/test/safety_test.dart) · [safety_monitor](../../app/test/safety_monitor_test.dart) · [Flutter test step](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775560)

## Findings and fixes

Completed trips with no recorded stops or boardings were disappearing from reports. The dashboard now counts these outages, skips unused scheduled trips, limits concurrent detail reads and identifies affected buses. Guest reports distinguish booked fares from gateway receipts.

## Field verification

Run a supervised test SOS and have the office acknowledge it. Compare a completed zero-record journey against the tracking CSV and verify a parent link expires.

## Evidence

- [dashboard/src/lib/tripSelection.test.ts](../../dashboard/src/lib/tripSelection.test.ts)
- [dashboard/src/lib/reports.test.ts](../../dashboard/src/lib/reports.test.ts)
- [functions/src/safety.test.ts](../../functions/src/safety.test.ts)
- [tests/e2e/m12-safety-reports.test.js](../../tests/e2e/m12-safety-reports.test.js)
