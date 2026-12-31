# 11 · Smart features

[Verification summary](README.md) · [Module specification](../modules/module-11-smart-features.md)

## Learned times and reminders

Tested weekday and time-slot selection on the campus clock, fallback to schedule, bounded traffic adjustments, walking time and the two-minute departure buffer.

## Firebase checks passed

The seed included learned times, reading them required a college account and a student could save walking time.

[View the emulator job](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775966)

## Mobile checks passed

Learned estimates, departure reminders, crowding and seat availability.

[smart](../../app/test/smart_test.dart) · [Flutter test step](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775560)

## Findings and fixes

No calculation error appeared in these tests. A correct reminder time still depends on the rider settings, phone permissions and delivery latency.

## Field verification

Compare a real reminder with the rider’s walking time. Verify opting out for a day affects the correct trip and resets on the next service date.

## Evidence

- [functions/src/learned.test.ts](../../functions/src/learned.test.ts)
- [app/test/smart_test.dart](../../app/test/smart_test.dart)
- [tests/e2e/m11-smart.test.js](../../tests/e2e/m11-smart.test.js)
