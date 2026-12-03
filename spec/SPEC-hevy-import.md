# Spec: hevy-import — V1

Status: approved 2026-12-03 · Map: [capability-map.md](capability-map.md) · Writes to: [SPEC-heavy-data.md](SPEC-heavy-data.md)

## Objective

A one-off import of my GreySkull history from Hevy into `heavy_sessions` and `heavy_sets`. Afterwards Stats has the full history, Claude can query it, and `heavy-program` works out my next session from real data.

## Source

The Hevy **Export Workouts** CSV (`workout_data.csv`) has one row per set with these columns: `title, start_time, end_time, description, exercise_title, superset_id, exercise_notes, set_index, set_type, weight_kg, reps, distance_km, duration_seconds, rpe`. `start_time` is local time, written like `2 Dec 2026, 07:08`. `weight_kg` includes the 8 kg bar.

**The CSV is never committed.** It's read in a Claude session, and only the generated SQL is handed over.

## Scope

- **Included:** workouts titled `Day A/C` or `Day B`, which is **60 sessions** from 2026-07-12 to 2026-12-02.
- **Excluded:** every other Hevy program (Ollie Bias, Calf Micro, Upper/Lower, Easy Strength), and all split squats (`Split Squat (Dumbbell)`, `Bulgarian Split Squat (Dumbbell)`).

## Exercise mapping

| Hevy `exercise_title` | `exercise` | `lift` | Notes |
|---|---|---|---|
| Bench Press (Barbell) | `bench` | bench | |
| Overhead Press (Barbell) | `standing-press` | press | Until 2026-11-18 |
| Seated Overhead Press (Barbell) | `seated-press` | press | From 2026-11-23 |
| Squat (Barbell) | `back-squat` | squat | Until 2026-09-19. Some sessions are technique resets under 8 kg, imported as-is. |
| Box Squat (Barbell) | `box-squat` | squat | From 2026-11-06 |
| Goblet Squat | `goblet-squat` | squat | Aug–Nov, mostly used as squat warm-ups (per my notes). Imported as `work` sets, with the notes kept. |
| Deadlift (Barbell) | `deadlift` | deadlift | |
| Chin Up (Assisted) | `chin-up` | chin | `weight_kg` and `band` are null: Hevy's assist numbers were made up. The Hevy value goes into `note` verbatim (e.g. `Hevy assist 30`) and isn't interpreted. |
| Inverted Row | `inverted-row` | row | Ring rows at bodyweight; `ring_height_cm` null |

An exercise not in this table makes the generator **stop with an error** rather than guess.

## Set kinds (Hevy marked every set as `normal`)

For each exercise in a session:
- **5+ lifts** (`bench`, `standing-press`, `seated-press`, `back-squat`, `box-squat`): the last 3 sets are working sets, and the last of them is `amrap`. Earlier sets are `warmup` if lighter than the first working set, otherwise `work`.
- **Deadlift:** the last set is `amrap`. Earlier sets are `warmup`.
- **Everything else:** `work`.
- `target_weight_kg` and `target_reps` are null, since Hevy has no targets.

This is right for the normal sessions. About 7 experimental sessions (Aug–Sep squat resets, one 2 Aug press session) will be approximate. Their notes are kept, so the context isn't lost.

## Field mapping

- **Session id:** `md5('hevy:' + start)::uuid`, worked out inside Postgres. **Set id:** `md5('hevy:' + start + ':' + exercise + ':' + set_index)::uuid`. The same CSV always produces the same ids.
- **Session columns:** `date` = the local date from `start_time`. `started_at` / `finished_at` = `start_time` / `end_time` in `Australia/Melbourne`. `day` = null. `program` = `'hevy'`. `source` = `'hevy'`. `note` = the Hevy title.
- **Set columns:** `position` = the order of the set in the file within the session. `exercise_notes` goes onto the first set of that exercise in the session.
- **`date` and `timestamp`:** taken from the session start.

## Output

Five self-contained parts of about 10 KB each (12 sessions per part), small enough to paste into the Supabase SQL editor on a phone. They're delivered in chat, never committed. Originally this was one 124 KB file, which was too big to paste on a phone.
- `insert … on conflict (id) do nothing`, so re-running is safe and never overwrites rows I've since edited in the app.
- It runs in a single transaction.
- It ends with a check: `select count(*)` for sessions and sets with `source = 'hevy'`. Expected: 60 sessions, and 672 minus 17 split-squat sets = **655 sets**.

The generator is a Python script run in a Claude session (scratchpad, not committed), since it's only needed once.

## Testing strategy

- **Before handing over:** the generator prints session and set counts by exercise and per-session summaries for the last 5 sessions, and checks them against the CSV.
- **After running:** `nextSession()` from `heavy-program` on the imported history gives **seated press 14 → box squat 34 → chin-ups**, plus deadlift 46 next time and **bench reset to 36**. I've confirmed these numbers.
- **Spot-check:** the rows for 2026-11-30 in `training_log` match Hevy.

## Boundaries

- **Always:** run after `heavy.sql` and `training_log.sql`.
- **Ask first:** importing any other Hevy program.
- **Never:** commit the CSV or the generated SQL; update or delete existing rows; guess a band.

## Success criteria

1. Running the SQL once creates 60 sessions and 655 sets. Running it again changes nothing.
2. Every imported working set matches the CSV's weight and reps.
3. The next session computed from the import is the one in the table above.

## Out of scope (deferred)

- The other Hevy programs and split squats (they can be added later with the same generator).
- Working out the bands from Hevy numbers or notes.

## Resolved

1. Time zone: `Australia/Melbourne`.
