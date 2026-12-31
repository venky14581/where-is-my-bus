# 04 · Live map

[Verification summary](README.md) · [Module specification](../modules/module-04-live-map.md)

## Map data quality

Dashboard tests cover running, stale, offline, ended and old positions. Additional cases cover coordinates beyond geographic bounds, invalid timestamps, unknown status and malformed optional fields.

## Firebase checks passed

A verified student could read the live position. The database rejected invalid writes. The emulator does not render map tiles.

[View the emulator job](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775966)

## Mobile checks passed

Invalid records, live and stale positions, and the student map screen.

[live_map](../../app/test/live_map_test.dart) · [Flutter test step](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775560)

## Findings and fixes

Unknown statuses could appear live. Invalid map points could reach the renderer and malformed optional fields could throw in Flutter. Both clients now filter invalid points and tolerate bad optional values. The student panel gives arrival and stop details more space.

## Field verification

Check marker movement and panel scrolling on a small phone, with large text and Tamil enabled. Confirm an offline bus shows its last known location.

## Evidence

- [dashboard/src/lib/lib.test.ts](../../dashboard/src/lib/lib.test.ts)
- [app/test/live_map_test.dart](../../app/test/live_map_test.dart)
- [Shared trip integration tests](../../tests/e2e/m03-trip-live-arrival.test.js)
