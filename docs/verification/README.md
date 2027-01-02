# Module verification

The [pilot plan](../pilot/pilot-plan.md) covers the remaining device, payment and field exercises. These reports cover the repository and test fixtures. They do not certify a live deployment.

## Results

Local checks passed 104 tests across Cloud Functions (55), the office dashboard (31), repository tooling (14) and Python (4). Both TypeScript builds and dashboard lint passed. The dashboard build warned about a JavaScript chunk over 500 kB. The two localization catalogs each contained the same 294 message keys.

**All five jobs passed** in [GitHub Actions run 52964383633](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633) on [commit 2d6eca7](https://github.com/venky14581/where-is-my-bus/commit/2d6eca7027e1ebf120d99e44a5e2c25cf7ef74bb). Hosted results include Flutter analysis and tests, Firebase security rules and end-to-end emulator tests, dashboard lint and build, backend compilation, tooling and Python. The hosted jobs repeat the local checks, so totals across runs overlap.

Local Flutter and emulator downloads returned HTTP 403. GitHub runners provided the missing verification. The [earlier mobile job](https://github.com/venky14581/where-is-my-bus/actions/runs/52964033105/job/163983614342) passed its tests but failed analysis on the rolling stable SDK, which flagged deprecated Material imports. Pinning CI to Flutter 3.38.3 matched the revision in `app/.metadata` and restored clean analysis. Migrating the UI imports remains work for a newer Flutter target.

## USB rehearsal update

The [updated build and signature verification](https://github.com/venky14581/where-is-my-bus/actions/runs/53000359203) passed. The [USB guide](../pilot/usb-rehearsal.md) explains how to rebuild it and measure screen-off updates. Physical testing remains pending.

The [follow-up verification run](https://github.com/venky14581/where-is-my-bus/actions/runs/52993617317) passed all five test jobs on `acd2122`. This includes 57 backend tests, 17 tooling tests and the new Firebase tracking observer exercise. APK packaging ran separately on identical app sources.

## Trip closure without Cloud Functions

**Passed on Android 14** with [the updated APK](https://github.com/venky14581/where-is-my-bus/actions/runs/53000359203/artifacts/18344467268). Both runs used the same test script, disposable Firebase databases and simulated route. The test disabled the Functions emulator and checked both stores after the app returned to Start Trip.

| APK revision | Screen-off updates | Longest gap | Firestore | Realtime Database |
| --- | --- | --- | --- | --- |
| [4992a35](https://github.com/venky14581/where-is-my-bus/actions/runs/53000396814/job/164104859423) | 45 in 45.004 s | 1.027 s | ended | running |
| [cf62038](https://github.com/venky14581/where-is-my-bus/actions/runs/53001485284/job/164108539818) | 45 in 45.004 s | 1.026 s | ended | ended |

The driver now keeps a listener attached while closing the live record. This prevents an empty initial cache from aborting the transaction. The transaction still checks the trip ID before each write. The backend mirror remains a fallback.

[All six selected checks passed](https://github.com/venky14581/where-is-my-bus/actions/runs/53001485284). [Screenshots and timing output](https://github.com/venky14581/where-is-my-bus/actions/runs/53001485284/artifacts/18344752232) and the APK have seven-day retention. [Repeat the drill](../pilot/cloud-android.md#isolate-android-trip-closure) to test another build. Both databases were reachable during this test. See the separate Firebase interruption exercise below. Physical-device GPS and mobile-network handoffs still need field testing.

## Android release signing passed with a disposable key

The [ARM64 release signing rehearsal](https://github.com/venky14581/where-is-my-bus/actions/runs/53315180393/job/165111025917) built the app, verified the APK signature and matched its certificate byte for byte with the temporary signing certificate. The runner removed the private key and did not publish the release APK. This verifies the signing process only. A pilot release still requires the team's permanent key and an approved Firebase project.

To repeat on `work`, run `gh workflow run ci.yml --ref work -f signing_check=true`. Before preparing an installation for riders, run `npm run pilot:config` and follow the [pilot plan](../pilot/pilot-plan.md#app). The checked-in example configuration intentionally fails the local readiness check. It contains demo settings and sample routes.

## Offline trip end and cold restart passed

[Android 14 cloud rehearsal](https://github.com/venky14581/where-is-my-bus/actions/runs/53314014236/job/165107384401) · [Timing and screenshots](https://github.com/venky14581/where-is-my-bus/actions/runs/53314014236/artifacts/18472171604) · [Repeat the drill](../pilot/cloud-android.md#end-a-trip-offline-and-restart)

The app delivered 45 simulated fixes in 45.003 seconds with the screen asleep. The longest gap was 1.009 seconds. The test then cut all four Firebase connections, confirmed a 31-second gap in updates, and ended the trip offline. Firestore still showed the trip running. After a force-stop, reconnection and cold restart, both Firestore and Realtime Database reported the original trip ended. The backend mirror was enabled for this exercise.

## Earlier rehearsal with Cloud Functions

The [Android 14 virtual device](https://github.com/venky14581/where-is-my-bus/actions/runs/52997281527/job/164094426442) ran the [demo APK](https://github.com/venky14581/where-is-my-bus/actions/runs/52992556003) against disposable Firebase services. The driver signed in, selected English and started a simulated trip. The observer received **45 updates over 45.001 seconds** with the display asleep. The longest gap was **1.014 seconds**. Firestore and Realtime Database both confirmed the trip ended. All six selected jobs passed in [run 52997281527](https://github.com/venky14581/where-is-my-bus/actions/runs/52997281527). The APK was reused, so the packaging job was skipped.

[Repeat this rehearsal](../pilot/cloud-android.md) · [Screenshots and timing output](https://github.com/venky14581/where-is-my-bus/actions/runs/52997281527/artifacts/18342939342) (seven-day retention). These results measure synthetic position delivery, not physical GPS or battery performance.

## Before a live pilot

- **Drivers** should exercise screen-off GPS, reconnection and restart on the actual phones.
- **Transport office** should validate SOS acknowledgement, map focus and tracking exports with pilot routes.
- **Payment operator** should verify the deployed webhook and scheduled lookup in Razorpay test mode. All automated gateway tests used simulated responses. Refund transfers require office action.

## Per-module reports

| Module | Focus |
| --- | --- |
| [01 · Setup and login](module-01-setup-and-login.md) | Driver IDs and PINs |
| [02 · Route and bus data](module-02-route-and-bus-data.md) | Route integrity |
| [03 · Driver trip and GPS](module-03-driver-trip-and-gps.md) | Trip completion and GPS recovery |
| [04 · Live map](module-04-live-map.md) | Map data quality |
| [05 · Arrival time](module-05-arrival-time.md) | ETA calculations |
| [06 · Alerts](module-06-alerts.md) | Notification delivery |
| [07 · Office dashboard](module-07-office-dashboard.md) | Office monitoring |
| [08 · Pass and QR scan](module-08-pass-and-qr-scan.md) | Bus passes and QR boarding |
| [09 · Missed-bus help](module-09-missed-bus-help.md) | Alternative bus seats |
| [10 · Evening seat booking](module-10-evening-seat-booking.md) | Payment recovery |
| [11 · Smart features](module-11-smart-features.md) | Learned times and reminders |
| [12 · Safety and reports](module-12-safety-and-reports.md) | Safety and reporting |
| [13 · Testing and pilot](module-13-testing-and-pilot.md) | Test environment and pilot readiness |

## Reproduce the checks

From the repository root after installing the [prerequisites](../../README.md#requirements) and dependencies, run the following commands. The Firebase suites use the demo project. For the exact runtime versions and install steps see [CI](../../.github/workflows/ci.yml).

```sh
npm --prefix functions run build
npm --prefix functions test
npm --prefix dashboard run lint
npm --prefix dashboard run build
npm --prefix dashboard test
npm run test:tools
python -m unittest discover -s ml
npm run test:rules
npm run test:e2e
(cd app && flutter pub get && flutter analyze && flutter test)
```
