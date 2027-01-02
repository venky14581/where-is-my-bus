# Cloud Android rehearsal

The manual CI workflow runs a driver trip on an Android 14 virtual phone with an existing USB demo APK. It uses a temporary Firebase project on the same GitHub runner. No production deployment, physical phone or payment account is involved.

## Run it on work

Use GitHub CLI from a checkout of this repository. If a successful USB build for the app revision is still available, use its run ID and skip the first command.

```sh
gh workflow run ci.yml --ref work -f usb_demo=true
gh run list --workflow ci.yml --branch work --limit 5
```

Wait for the build to finish. Use the successful workflow run ID, not the artifact ID. Select a trusted commit with the Android source you intend to test. Artifacts expire after seven days.

```sh
gh workflow run ci.yml --ref work -f android_run=BUILD_RUN_ID
gh run list --workflow ci.yml --branch work --limit 5
gh run watch REHEARSAL_RUN_ID --exit-status
```

## What the test covers

1. The runner validates the build branch, workflow, event and result. It verifies the APK checksum and installs the debug build with permissions pre-granted.
2. Android Debug Bridge forwards the virtual phone's local Firebase ports to Auth, Firestore, Realtime Database and Functions. The seed script creates demo accounts and routes.
3. The UI automation signs in as the seeded driver, chooses English, enables demo movement and starts a trip.
4. Android reports that the display is asleep. A local observer checks 45 seconds of simulated movement. It requires at least two fresh fixes, no gap of 30 seconds or more, no offline transition and a running final status.
5. The runner wakes the device, confirms End Trip, and checks that Firestore and Realtime Database both say ended for the same trip. The standard rehearsal runs the backend trip-end mirror.

Open the Android driver rehearsal job to see its notices. The android-rehearsal artifact contains the running and ended screens and timing.txt when those steps complete. An interrupted job may have only some files. Use the job result to determine success.

The test uses a simulated route. It does not exercise the GPS receiver, real network changes, OEM power restrictions, first-run permission prompts, or a bus full of students. Keep those exercises separate in the [physical rehearsal worksheet](rehearsal-results.csv).

## Isolate Android trip closure

To test the app's own completion write, run the same APK without the Functions emulator. This leaves Auth, Firestore and Realtime Database available. No deployed backend is contacted.

```sh
gh workflow run ci.yml --ref work -f android_run=BUILD_RUN_ID -f without_functions=true
```

Use the **Android driver rehearsal** job to evaluate this mode. The separate security rules and end-to-end job runs its own independent emulator suite with Functions enabled. Wait for a rehearsal to finish before dispatching another for the same branch.

After confirming End Trip, the app must return to Start Trip and both database statuses must reach `ended` within the polling window. A successful screen-off timing check alone is insufficient. If Firestore ends while the live record remains running, inspect the Android transaction and its cached snapshot. If neither ends, check connectivity and the pending end queue.

This drill simulates an unavailable backend mirror while the phone can still reach both databases. It does not cover losing network access, killing the app or restarting the phone during a write.

## End a trip offline and restart

Run the same rehearsal with the Firebase relay enabled. Use the standard Functions setting for this scenario.

```sh
gh workflow run ci.yml --ref work -f android_run=BUILD_RUN_ID -f offline_end=true
```

The test sends the virtual phone's four Firebase ports through a temporary loopback relay. After the screen-off measurement the test terminates the relay, verifies that the last position timestamp stays constant for 31 seconds and ends the trip. Firestore must still show the trip as running before reconnection. The test force-stops the app, restores forwarding and restarts the app. Both databases must then show the original trip as ended. This isolates a Firebase connection outage from GPS availability. The emulator itself remains powered on.
