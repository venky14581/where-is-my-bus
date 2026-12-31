# 06 · Alerts

[Verification summary](README.md) · [Module specification](../modules/module-06-alerts.md)

## Notification delivery

Tested recipient selection, language, preferences and delay thresholds. Simulated temporary errors, stale tokens, duplicate events, interrupted work and expired alerts.

## Firebase checks passed

The emulator recorded one trip-start alert, respected preferences, suppressed a repeated delay and exercised breakdown and announcement delivery.

[View the emulator job](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775966)

## Mobile checks passed

Notification settings, delay reports and breakdown confirmation.

[alerts](../../app/test/alerts_test.dart) · [Flutter test step](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775560)

## Findings and fixes

The earlier claim marker could suppress a retry after a failure. Added expiring processing leases, retry handling and stable feed IDs for starts and driver reports. Temporary per-device retries target failed recipients. Exhausted retries are logged.

## Field verification

Check actual FCM delivery on locked phones. A provider acceptance is not proof of display. A crash after sending but before recording completion can still duplicate a push.

## Evidence

- [functions/src/audience.test.ts](../../functions/src/audience.test.ts)
- [functions/src/runs.test.ts](../../functions/src/runs.test.ts)
- [functions/src/push.test.ts](../../functions/src/push.test.ts)
- [tests/e2e/m06-alerts.test.js](../../tests/e2e/m06-alerts.test.js)
