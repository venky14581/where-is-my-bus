# 02 · Route and bus data

[Verification summary](README.md) · [Module specification](../modules/module-02-route-and-bus-data.md)

## Route integrity

Tested the 3 bundled routes, 3 buses and 17 stops against road paths. Checked increasing stop times and distances, stop ID uniqueness, bus assignments and references to alternative routes. CSV and dashboard validation tests also passed.

## Firebase checks passed

The seed loaded all three routes and assigned drivers. A verified student saved a stop on the selected route.

[View the emulator job](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775966)

## Mobile checks passed

Choosing and changing stops, removal of a route and driver assignments.

[route_choice](../../app/test/route_choice_test.dart) · [Flutter test step](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775560)

## Findings and fixes

Added a regression test against the actual bundled files. No broken references or reversed segments were found in that sample.

## Field verification

Before importing real routes, compare each pickup point with the roadside location and confirm the assigned bus and driver.

## Evidence

- [tests/tools/pilot-checks.test.js](../../tests/tools/pilot-checks.test.js)
- [tests/tools/routes-csv.test.js](../../tests/tools/routes-csv.test.js)
- [tests/e2e/m02-base-data.test.js](../../tests/e2e/m02-base-data.test.js)
