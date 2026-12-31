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
5. The runner wakes the device, confirms End Trip, and checks that Firestore and Realtime Database both say ended for the same trip. The backend trip-end mirror must be running.

Open the Android driver rehearsal job to see its notices. The android-rehearsal artifact contains the running and ended screens and timing.txt when those steps complete. An interrupted job may have only some files. Use the job result to determine success.

The test uses a simulated route. It does not exercise the GPS receiver, real network changes, OEM power restrictions, first-run permission prompts, or a bus full of students. Keep those exercises separate in the [physical rehearsal worksheet](rehearsal-results.csv).
