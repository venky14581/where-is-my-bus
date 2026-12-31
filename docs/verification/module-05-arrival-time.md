# 05 · Arrival time

[Verification summary](README.md) · [Module specification](../modules/module-05-arrival-time.md)

## ETA calculations

Ran the Python tests for segment ordering in both directions, time slots, minimum sample size for delay patterns and pairwise ETA scoring. Functions tests covered time-slot selection and timetable fallback.

## Firebase checks passed

Only stops on the route accepted arrival records. A student could read the recorded times.

[View the emulator job](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775966)

## Mobile checks passed

Arrival predictions, passed stops and schedule-only display while offline.

[arrival](../../app/test/arrival_test.dart) · [arrival_screens](../../app/test/arrival_screens_test.dart) · [Flutter test step](https://github.com/venky14581/where-is-my-bus/actions/runs/52964383633/job/163984775560)

## Findings and fixes

The tested examples passed. These checks establish calculation behavior. No pilot accuracy figure is available.

## Field verification

Train on earlier days and evaluate later journeys separately. Report sample counts, mean absolute error and the share within two minutes for each prediction horizon.

## Evidence

- [ml/test_trips.py](../../ml/test_trips.py)
- [ml/evaluate_eta.py](../../ml/evaluate_eta.py)
- [functions/src/learned.test.ts](../../functions/src/learned.test.ts)
- [app/test/arrival_test.dart](../../app/test/arrival_test.dart)
- [Shared trip integration tests](../../tests/e2e/m03-trip-live-arrival.test.js)
