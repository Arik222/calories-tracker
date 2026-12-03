# Calories Tracker — current project handoff

Updated: 2026-10-29. Based on local source inspection; production database settings and deployment status have not been verified.

## Product and architecture

A live Hebrew RTL calorie tracker used daily. Vanilla HTML, CSS and JavaScript live together in `index.html`; no frontend build step. Supabase supplies Auth and Postgres directly from the browser. Chart.js and Supabase JS load from CDN; Heebo loads from Google Fonts.

`www/index.html` is currently identical to the root app. Capacitor uses `www` as its web directory, but Android is configured to load https://calories-tracker-kappa.vercel.app remotely. Native MainActivity extends BridgeActivity without custom logic.

Git repository: Arik222/calories-tracker. Earlier handoff describes Vercel auto-deployment on pushes to main; verify the remote configuration before relying on it. `vercel.json` defines CSP and other security headers. No deployment was performed during this handoff.

## Current behavior

- Email/password registration with confirmation and Google OAuth. Startup validates identity with `auth.getUser()`; auth events handle sign-in/out.
- Signup metadata includes optional personal details and terms acceptance. A consent gate requires acceptance of the current terms version (`2026-04-16`).
- Food catalog, custom foods, categories, search, quantities and exercise tracking.
- Balance = target − consumed + burned. Totals round after summation.
- Active date belongs to the user, independent of the clock. Finalizing advances exactly one day after the motivational dialog.
- Save writes selected food/exercise entries, removes unchecked saved entries and recalculates the daily summary. Finalize derives the summary from stored entries, not unsaved screen values.
- Graphs show completed summaries. Range buttons take the last 7/30 recorded days or all records, not necessarily consecutive calendar days. Summary includes the existing calorie-to-kg conversion.
- Target history applies targets by effective date. Target changes save separately after an 800 ms delay.
- Editing a food's name or calorie value applies to all historical entries for that user. Calorie edits recalculate affected summaries and currently mark them completed.
- Removing food with × queues deletion until Save: deletes entries from the active date forward and records visibility from that date. Custom foods are also removed from the personal catalog.
- Category expansion is persisted per user. Settings include personal details and account deletion. Profile timestamps and milestone fields exist; milestone dialogs are implemented, but their invocation should be checked before assuming they appear.

## Data and security

Tables referenced by current app: profiles, daily_food_entries, daily_exercise_entries, daily_summaries, user_tracking_state, calorie_target_history, user_custom_foods, user_category_state, user_food_visibility, user_terms_consents.

Public Supabase URL and publishable key in the browser are intentional. User isolation depends on database RLS. Local SQL describes policies but does not prove production state.

`delete_my_account()` deletes the caller's data and auth row; newer tables rely on cascading foreign keys. Consent RPC was introduced then removed by later migrations. Do not rerun migration files indiscriminately.

SQL files do not form a complete reproducible schema: definitions for some later tables/columns and numeric calorie type changes are missing. Inspect actual schema before database work.

## October 29 maintenance changes (local, not deployed)

- Daily save queries and summary reads/writes reject Supabase errors instead of silently ignoring them.
- Failed saving displays a Hebrew warning, restores the Save button and keeps a retry flag. No success indication on failure.
- Saving before date changes, sign-out or finalization must succeed before continuing.
- Tracking-date persistence is checked before changing the in-memory date.
- Parallel save operations settle before a retry is allowed. Affected summary dates remain queued if deletion/recalculation fails.
- Pending removals trigger unsaved-change detection.
- Root and www app copies remain identical.

Writes are still multiple requests, not a database transaction. Partial success is possible; the error message states this. This patch does not harden every other app write path.

## Tests and local work

- Existing QUnit suite: `tests.html`. Includes isolated copies of helper logic and source-pattern checks, so it does not prove end-to-end database behavior.
- Existing runner: serve the root on port 8080, then `node run-tests.js` (Playwright/Chromium required; QUnit loads over the network).
- CI: `.github/workflows/tests.yml`, runs on main pushes and PRs. `npm test` is still a placeholder.
- New local regression checks: `node tests/save-errors.cjs`; executes the actual action functions with simulated failures, checks navigation/sign-out/finalization abort, button recovery, parallel settling, success feedback and app-copy equality.
- `backup.js` is an unfinished script with placeholder credentials, incomplete table coverage and ESM imports in a CommonJS project. It does not establish that backups are running. Never place a service-role key in browser files.
- `config.js` is a legacy unused config; retained.
- Android plans are historical task-specific instructions, not evidence the builds were completed.
- Pre-existing local changes: package.json/package-lock.json modified; .claude, Android plans, android, backup.js and pictures untracked. Preserve them.

## Remaining known concerns

- Separate target autosave, inline historical edits, reset-day and several startup/read paths still need systematic error handling.
- recalcSummaryForDate uses the visible target even when invoked for a different date during propagated deletion.
- Default-catalog edits persist in historical entries but only change the built-in catalog in memory.
- Settings populate stored kg/cm directly even when the selected display units are lb/inch.
- New-user real-today helper uses UTC; near local midnight it can differ from the local date.
- Client-only multi-request writes can partially succeed and concurrent devices can overwrite changes.

The old edit-button handler conflict described in the March handoff is already fixed: createFoodRow uses onclick consistently. SECURITY_OVERVIEW.md is historical and includes outdated claims (getSession on startup, exactly three empty innerHTML assignments, complete schema/RLS coverage); use current code and actual database inspection as authority.

## Daily reminders — 2026-10-29

The reminder below Save/Finalize/Reset is per user AND tracking date, up to 4000 characters. `daily_reminders` stores `(user_id, tracking_date, reminder_text, updated_at)` with a composite primary key, owner-only authenticated RLS and cascading account deletion. Apply `supabase-migration-daily-reminders.sql` before deploying this version. The migration preserves the previous account-wide metadata note on each user's current tracking date without overwriting existing daily notes; original metadata remains as a backup.

Daily notes autosave independently of calorie saves. New visited dates get an empty row; returning to a date loads its previous note. Resetting calorie entries does not clear notes. Immediate local drafts are keyed by user and date, with a one-second debounce before database sync. Requests capture their original user/date so late responses cannot write to another day. Loading disables the field until its note is known; failed loads/saves expose an inline retry control. Local unsynced drafts recover on revisiting their date. Other devices see notes on next load; simultaneous device edits use last-write-wins.

Tests: `node tests/reminder.cjs` covers date/user separation, blank database rows, historical retrieval, in-flight writes during date changes, failure/retry and clearing. `node tests/save-errors.cjs` covers calorie save failures. No Supabase Auth metadata writes are used for new notes.

## Additional graph design — 2026-10-29

Original chart and range controls remain intact. Below them, three dark cards show last 7 completed records, last 30 or all records using the same filtered `daily_summaries` response without new queries. Bar charts use mint, violet and amber for positive balances and pink for negative values. Each card shows its period total, absolute kg equivalent using the existing 7700 formula, record count/date span, period average and period best. Card charts are destroyed on reload; design failures are isolated from original rendering. Mobile rendering checked at 390px without horizontal overflow. Regression test: `node tests/graphs.cjs`.

## Body measurements — 2026-11-01

Settings now includes a separate dated measurement form, optional arm/chest/abdomen/leg circumference fields in cm (one decimal), notes, editable history and a selectable per-area chart. One row per user/date in `body_measurements`; saving an existing date requires confirmation. Dates default to the user's local current date, independent of calorie tracking dates. Partial measurements are allowed, at least one area is required; missing values are excluded from that area's chart and comparison. Metric cards compare each area's latest two available values. Abdomen decrease is green and increase amber per the user's goal; other changes are neutral, without inferring fat/muscle changes. The initial implementation uses one arm and one leg measurement; consistent-side guidance is displayed. No profile height/weight or calorie history is modified.

Applied `supabase-migration-body-measurements.sql` to production with owner-only authenticated RLS, composite key, value checks and cascading account deletion. No test measurement records were written to production. Regression browser test uses a simulated database: `node tests/body-measurements.cjs` (Playwright Chromium required). Covers separate dated history, partial fields, per-area graph values, decimal differences, overwrite confirmation, save failure, validation, account isolation and 390px mobile overflow. Visual inspection also used real Chart.js with simulated records.

## Repeat consent prompt fix — 2026-11-19

Consent checking now performs an existence query with limit(1), tolerating older duplicate user/version consent records. Previously maybeSingle() returned an error for duplicates, causing the gate on each startup; the approval path treated duplicate-key errors as success and hid the gate without verifying readability. Production inspection confirmed one account has 405 records for terms version 2026-04-16; the other five accounts have one each. The diagnostic used aggregate counts without exposing user identities. The deployed existence query handles the confirmed duplicate-record case. No users' consent records have been created, changed or deleted for this fix.

Read failures show a separate retry screen, not a new request for consent. Agreement saving is guarded against double clicks, checks for an existing record first, verifies persistence/readability, and shows errors visibly. Genuine missing consent and future terms versions still require agreement by the user. Tests: node tests/consent.cjs covers repeat visits with duplicates, per-user/version isolation, click concurrency, lookup failure and save failure.

## CI runner compatibility — 2026-11-19

Run Tests failed during Chromium dependency installation because ubuntu-latest resolved to Ubuntu 26.04, unsupported by the resolved Playwright 1.59.1. No browser tests ran in those failed jobs; the four Node regression scripts passed before browser installation. Pin the job runner to ubuntu-24.04 so hosted image major-version changes do not silently break browser setup. App code and user data are unchanged by this CI fix.

## One-time encouragement announcement

An additional account-wide announcement shows the exact user-requested Hebrew encouragement text on the next app open after consent. It uses a dedicated modal and `announcement_2026_12_03` boolean in Supabase user metadata, acknowledged only when dismissed. Per-user local acknowledgement avoids repeat display if metadata sync fails and retries synchronization on a later visit. No schema migration, user targeting, or existing milestone flags are required. Announcement text is identical for all accounts as requested. Regression: `node tests/december-message.cjs`. Existing uncommitted days-count cheer work is preserved locally and excluded from this announcement commit.
