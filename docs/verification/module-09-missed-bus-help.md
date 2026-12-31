# 09 · Missed-bus help

[Verification summary](README.md) · [Module specification](../modules/module-09-missed-bus-help.md)

## Alternative bus seats

Six backend checks covered route eligibility, seat counts, pickup order, passed stops, hold release and the campus service date. The new bundled-data check verified alternative route references.

## Firebase checks passed

The emulator exercised seat holds, refused invalid pickup requests and returned the seat after the bus passed the stop.

[View the emulator job](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775966)

## Mobile checks passed

Pickup options, held seats and full buses.

[missed_bus](../../app/test/missed_bus_test.dart) · [Flutter test step](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775560)

## Findings and fixes

No failure appeared in the local eligibility or hold calculations. The checks use fixtures and a small route set.

## Field verification

Have two test riders request the final seat at the same time. Verify capacity stays within the bus limit and the unused hold is released when the pickup is passed.

## Evidence

- [functions/src/missedBus.test.ts](../../functions/src/missedBus.test.ts)
- [app/test/missed_bus_test.dart](../../app/test/missed_bus_test.dart)
- [tests/e2e/m09-missed-bus.test.js](../../tests/e2e/m09-missed-bus.test.js)
