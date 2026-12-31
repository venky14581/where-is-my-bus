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

## Screen-off measurement

The [local observer](../../scripts/check-tracking.mjs) tracks arrival gaps without logging coordinates. [Timing tests](../../tests/tools/tracking-window.test.js) passed for regular updates, replayed timestamps, disconnection and a silent tail. The command exits with status 2 when the local emulator hub is unavailable. See the [USB rehearsal](../pilot/usb-rehearsal.md) for the 20-minute run.

The [emulator test](https://github.com/venky14581/where-is-my-bus/actions/runs/52993617317/job/164082136196) passed with the observer reading a 10-second stream of synthetic fixes. It verified receipt of multiple updates and checked the summary for coordinate leakage.

## Android cloud rehearsal passed

The [Android 14 virtual device](https://github.com/venky14581/where-is-my-bus/actions/runs/52997281527/job/164094426442) ran the [demo APK](https://github.com/venky14581/where-is-my-bus/actions/runs/52992556003) against disposable Firebase services. The driver signed in, selected English and started a simulated trip. The observer received **45 updates over 45.001 seconds** with the display asleep. The longest gap was **1.014 seconds**. Firestore and Realtime Database both confirmed the trip ended. All six selected jobs passed in [run 52997281527](https://github.com/venky14581/where-is-my-bus/actions/runs/52997281527). The APK was reused, so the packaging job was skipped.

In the [earlier drill without Functions](https://github.com/venky14581/where-is-my-bus/actions/runs/52996452193/job/164091646294), the UI returned to Start Trip but the live record did not confirm closure within 12 seconds. The successful drill included the trip-end mirror and allowed up to 45 seconds for both stores. This leaves phone-only closure during backend outages unverified.

[Repeat this rehearsal](../pilot/cloud-android.md) · [Screenshots and timing output](https://github.com/venky14581/where-is-my-bus/actions/runs/52997281527/artifacts/18342939342) (seven-day retention). These results measure synthetic position delivery, not physical GPS or battery performance.

## Field verification

Lock the phone for 20 minutes. Disconnect for two minutes, end offline and restart. Verify both databases eventually show the trip ended and the following trip stays live.

## Evidence

- [functions/src/tripRecovery.test.ts](../../functions/src/tripRecovery.test.ts)
- [app/test/trip_controller_test.dart](../../app/test/trip_controller_test.dart)
- [tests/e2e/m03-trip-live-arrival.test.js](../../tests/e2e/m03-trip-live-arrival.test.js)
