# 13 · Testing and pilot

[Verification summary](README.md) · [Module specification](../modules/module-13-testing-and-pilot.md)

## Test environment and pilot readiness

Ran the tooling checks, including route import validation, driver and office configuration fixtures, road geometry and the sample data cross-check. Checked CI configuration against Java 21.

## Firebase checks passed

Firebase security rules and end-to-end suites ran successfully in GitHub Actions on Java 21. These suites use disposable emulator data.

[View the emulator job](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775966)

## Additional checks

The first mobile analyzer run flagged deprecated Material imports on rolling stable Flutter. CI now uses the project SDK, Flutter 3.38.3. Both analysis and tests passed on that version. Plan a Material migration before adopting the newer SDK.

## Findings and fixes

The latest Firebase CLI required Java 25. Pinned CLI 14.27.0 to match the existing Java 21 workflow. Extended the field test and payment recovery instructions.

## USB rehearsal package

The [Android build job](https://github.com/venky14581/where-is-my-bus/actions/runs/52992556003/job/164078569269) built and signature-verified a debug APK from `4992a35` and uploaded it with SHA256SUMS. Follow the [USB setup](../pilot/usb-rehearsal.md) on a dedicated phone. The [six field exercises](../pilot/rehearsal-results.csv) are pending. The USB demo uses Firebase emulators and cannot validate real gateway or cellular behavior.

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

## Field verification

Use the pilot plan with real project credentials, test-mode payments and participating drivers. No production data, hardware trial or student onboarding was part of this verification.

## Evidence

- [scripts/pilot-check.mjs](../../scripts/pilot-check.mjs)
- [docs/pilot/pilot-plan.md](../../docs/pilot/pilot-plan.md)
- [.github/workflows/ci.yml](../../.github/workflows/ci.yml)
