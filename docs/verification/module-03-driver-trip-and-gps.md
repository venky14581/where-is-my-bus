# 03 · Driver trip and GPS

[Verification summary](README.md) · [Module specification](../modules/module-03-driver-trip-and-gps.md)

## Trip completion and GPS recovery

Simulated end synchronization against an offline bus, a newer position, a different trip, an already closed record and a resumed trip. Only the matching older position was closed.

## Firebase checks passed

The emulator accepted an assigned driver, observed disconnect status and mirrored a Firestore end to the live database before the driver resumed.

[View the emulator job](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775966)

## Mobile checks passed

Location permissions, mock readings, returning from a network outage and replaying a failed trip end.

[driver_trip](../../app/test/driver_trip_test.dart) · [trip_controller](../../app/test/trip_controller_test.dart) · [trip_logic](../../app/test/trip_logic_test.dart) · [Flutter test step](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775560)

## Findings and fixes

The phone could lose an unconfirmed trip end or publish an old fix after reconnecting. Added persistent pending ends, retries, a server-side live record update, GPS stream recovery and stale-fix rejection. The driver indicator warns after 30 seconds without an acknowledged position.

## Field verification

Lock the phone for 20 minutes. Disconnect for two minutes, end offline and restart. Verify both databases eventually show the trip ended and the following trip stays live.

## Evidence

- [functions/src/tripRecovery.test.ts](../../functions/src/tripRecovery.test.ts)
- [app/test/trip_controller_test.dart](../../app/test/trip_controller_test.dart)
- [tests/e2e/m03-trip-live-arrival.test.js](../../tests/e2e/m03-trip-live-arrival.test.js)
