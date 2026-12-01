# Contributing

Thanks for helping. Everything runs locally on the Firebase emulators, so you
never need access to the real project to work on the app, the dashboard or
the functions. The [README](README.md) has the full setup.

## Workflow

1. Branch from `main`: `feature/<short-name>` or `fix/<short-name>`.
2. Keep each pull request to one change. If it touches several parts (app,
   dashboard, functions, rules), say why in the description.
3. Run the checks for the parts you changed (below). CI runs all of them on
   every pull request.
4. Open the pull request with the template filled in, including how you
   tested it and screenshots for anything visible.

## Checks

| Changed | Run |
| --- | --- |
| `app/` | `cd app && flutter analyze && flutter test` |
| `dashboard/` | `npm --prefix dashboard run lint`, `npm --prefix dashboard test`, `npm --prefix dashboard run build` |
| `functions/` | `npm --prefix functions run build && npm run test:functions` |
| `firestore.rules`, `database.rules.json` | `npm run test:rules` (needs Java 21+) |
| Anything server-side | `npm run test:e2e` (empties and re-seeds the emulators) |
| `scripts/` | `npm run test:tools` |
| `ml/` | `ml/.venv/Scripts/python -m unittest discover -s ml` |

## Rules of thumb

- **Security rules are the access control.** Any new collection or field a
  client writes needs a rule and a test in `tests/rules/`.
- **Text the user sees is translated.** Add app strings to both
  `app/lib/l10n/app_en.arb` and `app_ta.arb`.
- **No real data or secrets in the repo.** Demo accounts live in
  `scripts/seed-emulators.mjs`; payment keys go in `functions/.env`, which is
  ignored.
- **Update the module doc** in `docs/modules/` when a module's behaviour
  changes, so the Done-when checks stay true.
- Times are campus time (Asia/Kolkata), not the viewer's time zone. In the
  dashboard use `campusToday()` from `dashboard/src/data/reportData.ts`; in
  the app read the time through `clockProvider` (`app/lib/core/clock.dart`)
  so tests can set it.

## Reporting a bug

Use the bug report template. Say whether it was on a phone (model, Android
version) or the web, on the emulators or a real project, and which account
type (student, driver, office).
