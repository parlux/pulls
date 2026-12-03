# Tasks: Heavy training in Pulls

Plan: [plan.md](plan.md). Sizes are XS ≤1 section, S 1–2 files, M 3–5 files. `index.html` changes always include `sw.js` (`CACHE` bump).

## Phase 1: Data

### Task 1: Heavy tables and the `training_log` view (SQL)
Write `supabase/heavy.sql` and `supabase/training_log.sql` per SPEC-heavy-data.
- [x] Both scripts can be re-run safely, and include RLS, `updated_at` triggers, column comments and indexes
- [x] `training_log` covers heavy, easy and calf, with `security_invoker`
- [x] **Gate:** you run both scripts; `select * from training_log limit 50` returns easy and calf rows
- Verify: SQL reviewed; your query result
- Files: `supabase/heavy.sql`, `supabase/training_log.sql` · Deps: none · Size: S

### Task 2: Sync heavy sessions and sets
Add `heavySessions` and `heavySets` to `SYNC_TABLES` (sessions first), with caches, field builders, normalisers, and cascading delete.
- [x] Rows created offline are saved locally, survive a reload, and push with the spec's columns, sessions first
- [x] Push bodies for the existing tables are unchanged (regression check)
- Verify: `node tests/sync.test.js` (Playwright, mocked Supabase)
- Files: `index.html`, `sw.js`, `tests/sync.test.js` · Deps: 1 (run) · Size: S

### Task 3: Import Hevy history
Generator (scratchpad) → `supabase/heavy_import.sql` (gitignored), per SPEC-hevy-import.
- [x] 60 sessions and 655 sets; split squats and other programs excluded; unknown exercise names stop it
- [x] Re-running changes nothing (deterministic ids, `on conflict do nothing`)
- [x] **Gate:** you run it; the closing counts match
- Verify: generator summary of the last 5 sessions against Hevy; counts query
- Files: none committed · Deps: 1 (run) · Size: S

### Checkpoint A
- [x] Imported history is in Supabase and visible in `training_log`
- [ ] The app syncs it to the device (cache holds 60 sessions)

## Phase 2: Program

### Task 4: `HEAVY_PROGRAM` and its rules
Pure functions: `nextSession`, `nextTarget`, `outcome`, `warmups`, `platesPerSide`, per SPEC-heavy-program.
- [x] The book's examples pass (reset to 90% rounded down to an even kg; double jump only when on; S-D-S rotation across a missed session; bench and press alternating, with the pull lift following)
- [x] Every 1 kg step from 8 to 98 kg loads correctly; 99+ is flagged
- [x] On the imported history: **seated press 14 → box squat 34 → chin-ups**; deadlift 46 and bench 36 next
- Verify: `node tests/program.test.js`
- Files: `index.html`, `sw.js`, `tests/program.test.js` · Deps: 2 · Size: S

### Task 5: Heavy card on Today (read-only)
A card at the top of the current Today page showing the next session's lifts and weights. The Start button is disabled until Phase 3.
- [x] Shows the right next session from synced data, and updates after a sync
- Verify: Playwright screenshot with fixture data; **you check it on your phone against what you'd expect**
- Files: `index.html`, `sw.js` · Deps: 4 · Size: XS

### Checkpoint B
- [x] You've confirmed the Today card matches your next GreySkull session

## Phase 3: Session (major: screenshots reviewed before merging)

### Task 6: Core session screen
Start and resume; full-screen set list; log barbell warm-up and work sets with one tap (−/+ stepper); plate diagram; count-up rest timer (2:00 cue, 6:00 highlight); wake lock; session row on first set.
- [x] A session can be run to the AMRAP set using only the log button; every set is saved when logged
- [x] Reloading mid-session resumes on the same set; logging works offline
- Verify: `node tests/session.test.js` (core flow, reload, offline) + screenshots
- Files: `index.html`, `sw.js`, `tests/session.test.js` · Deps: 5 · Size: M

### Task 7: AMRAP, finishing and auto-finish
Rep grid; result and next weight; double-jump toggle at 10+; finish summary with note; auto-finish after 1 h with no set logged.
- [x] AMRAP 11 on box squat 34 → "Next: 35"; under 5 → reset shown; 10+ press → double-jump toggle defaults on
- [x] An open session with its last set over 1 h ago is finished at the time of that last set
- Verify: session tests extended + screenshots
- Files: `index.html`, `sw.js`, `tests/session.test.js` · Deps: 6 · Size: S

### Task 8: Special sets
Assisted full-depth squats; overcoming back squats through the hold timer (seconds); chin-up band pills defaulting to the last band; ring rows with a ring-height stepper (asked the first time).
- [x] A squat day's warm-up block logs reps and seconds rows correctly
- [x] A chin-up session records the band, and ring rows record the ring height; both carry into next time
- Verify: session tests extended + screenshots
- Files: `index.html`, `sw.js`, `tests/session.test.js` · Deps: 6 · Size: S

### Task 9: In-session changes
Change weight (warm-ups recalculated); swap (seated ↔ standing press, box ↔ back squat); skip set or exercise; edit or delete a logged set; discard session (confirmed in the app).
- [x] Each action produces the rows the spec describes and is reflected in the next target
- Verify: session tests extended
- Files: `index.html`, `sw.js`, `tests/session.test.js` · Deps: 7, 8 · Size: S

### Checkpoint C: Hevy can be retired
- [x] All session tests pass; you've reviewed the screenshots → merge
- [x] You do a real gym session in the app, and the logged rows check out in `training_log` (2026-12-04)

## Phase 4: Today redesign (major: review before merging)

### Task 10: Header menu; remove day tags
Sync status and refresh go into a `⋯` menu, with a sync-state dot on the button. Remove the day-tag UI (Today pills, Tag a past day, history tags) and keep the `checkins` data.
- [x] Sign-in and refresh are reachable from the menu; an unsynced state is still visible
- [x] Logging regression: easy-strength and calf push bodies are unchanged
- Verify: `node tests/today.test.js` + screenshots
- Files: `index.html`, `sw.js`, `tests/today.test.js` · Deps: C · Size: S

### Task 11: Program pages
Move the easy-strength and calf content off Today into pages with a back arrow. Same elements and IDs, and the same logging.
- [x] Every log action works from the program pages exactly as before
- Verify: today tests (logging regression) + screenshots
- Files: `index.html`, `sw.js`, `tests/today.test.js` · Deps: 10 · Size: M

### Task 12: Up next / Also today / Done
Fixed order calf → heavy → easy strength; progress per line; the Heavy card moves into this layout.
- [x] The 5 day states in the spec render correctly; with everything due, Today fits on one phone screen
- Verify: today tests + screenshots of each state
- Files: `index.html`, `sw.js`, `tests/today.test.js` · Deps: 11 · Size: S

### Checkpoint D
- [ ] You've reviewed the screenshots → merge; you've lived with it for a day (merged 2026-12-03 at your request; screenshots sent after)

## Phase 5: Stats (major: review before merging)

### Task 13: Stats tab
Two tabs (Today · Stats); Daily | Calf | Lift filter (remembered); existing Progress and History moved in unchanged; the "View progress" link is retargeted.
- [x] Everything from the old Progress and History tabs is reachable; the CSV exports work
- Verify: `node tests/stats.test.js` + screenshots
- Files: `index.html`, `sw.js`, `tests/stats.test.js` · Deps: D · Size: M

### Task 14: Lift charts
e1RM line plus top working weight, reset marks and a headline; chin-ups and rows by reps, with band and ring-height changes marked; 1M/3M/6M/All.
- [x] e1RM matches hand-worked values (33 × 11 → 45.1 kg); continuous across the Hevy and app boundary
- Verify: stats tests + screenshots
- Files: `index.html`, `sw.js`, `tests/stats.test.js` · Deps: 13 · Size: S

### Task 15: Lift history and CSV
Session cards with working sets, warm-ups folded, tap to expand; Lift CSV with one row per set.
- [x] The CSV row count equals the synced `heavy_sets`
- Verify: stats tests + screenshots
- Files: `index.html`, `sw.js`, `tests/stats.test.js` · Deps: 13 · Size: S

### Checkpoint E: Done
- [x] All success criteria in the six specs are met; you've reviewed them → merge (2026-12-03)
