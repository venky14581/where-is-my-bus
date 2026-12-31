# Android USB rehearsal

Use this package on a dedicated Android test phone and a trusted computer. It is a debug APK with a temporary signing key and uses cleartext connections to local Firebase emulators. It shares the application ID with the normal app. Do not install it over an existing copy or distribute it to students.

## Prepare the computer

1. Check out the `work` branch. Install the [repository prerequisites](../../README.md#requirements) and Android platform tools. Use Node 22 and Java 21 for Firebase.
2. From the project root, run `npm ci` and `npm --prefix functions ci`. Start `npm run emulators` and keep it running. Use another terminal for the remaining commands.
3. Run `npm run seed`, `npm run demo-ready` and `npm run pilot-check`. Investigate any failures before testing. Do not run the end-to-end suite during this session because it resets emulator data.
4. Open the successful APK run on GitHub. To rebuild, run `gh workflow run ci.yml --ref work -f usb_demo=true` and wait for the Android job to pass. Download the **bus-usb-demo** artifact, available for seven days. Extract it to a separate folder. In that folder run `sha256sum -c SHA256SUMS` on Linux or `shasum -a 256 -c SHA256SUMS` on macOS. On Windows compare `Get-FileHash app-debug.apk -Algorithm SHA256` with the checksum file.

## Connect one test phone

Enable USB debugging, connect by cable, unlock and approve only the trusted computer. Confirm `adb devices` shows a single authorized device. Run the following commands in the extracted artifact folder.

```sh
adb reverse tcp:9099 tcp:9099
adb reverse tcp:8080 tcp:8080
adb reverse tcp:9000 tcp:9000
adb reverse tcp:5001 tcp:5001
adb reverse --list
adb install app-debug.apk
```

If installation reports an existing package, use a clean test phone. Keep the phone connected. Repeat the four forwarding commands after reconnecting.

## Measure real GPS delivery

Use the seeded DRV001 account from [the seed script](../../scripts/seed-emulators.mjs) and bus-01. Leave simulated driving **off**. Start a trip outdoors with location and notification permissions enabled. Wait for the first successful position. Lock the screen and immediately run this from the repository root.

```sh
npm run check:tracking -- bus-01 1200
```

Keep the trip active for the full 20 minutes. A passenger should operate the equipment. Record the JSON summary in [the worksheet](rehearsal-results.csv). Exit 0 means at least two fresh updates, no offline transition, no gap of 30 seconds or more and a running status at the end. Exit 1 indicates an interruption or insufficient updates. Exit 2 means the emulator hub or database was unavailable at startup. The summary contains no GPS coordinates.

The observer measures arrival gaps on the computer. USB power and forwarding can change power management and connectivity. A successful USB run does not establish cellular or battery-only reliability.

## Recovery and cleanup

Run the [tracking recovery drill](pilot-plan.md#tracking-recovery-field-test) separately. To simulate a loss of connectivity over USB, disconnect the cable, then reconnect and repeat the forwarding commands. Turning off Wi-Fi alone leaves USB connected. Check that updates resume and that ending the trip clears the live marker.

Remove only the forwards created for this rehearsal. Disable USB debugging and revoke the computer authorization when done.

```sh
adb reverse --remove tcp:9099
adb reverse --remove tcp:8080
adb reverse --remove tcp:9000
adb reverse --remove tcp:5001
```

## Payment boundary

The emulator uses demo checkout. Use the [Razorpay test-mode drill](pilot-plan.md#payment-recovery-drill) only in an authorized test project. Never enter live payment details in this rehearsal.
