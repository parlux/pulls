# Spec: heavy-data — V1

Status: approved 2026-12-03 · Map: [capability-map.md](capability-map.md)

## Objective

Store every heavy-training set, whether logged in the app or imported from Hevy, in a shape that:
1. works with the app's existing offline-first sync, with no new sync machinery, and
2. Claude can read with no explanation beyond what's in the database (one row per set, plain names, commented columns).

Also add one read-only view, `training_log`, which lists all three programs (heavy, easy strength, calf) in the same long format, ready for the V2 MCP connection.

## Tech stack

Existing: a single `index.html` PWA in vanilla JS; Supabase Postgres through PostgREST; a localStorage cache; device-made UUIDs; push and pull through `SYNC_TABLES`. No new dependencies.

## Data model

### `heavy_sessions`: one row per workout

| Column | Type | Notes |
|---|---|---|
| `id` | uuid pk | Made on the device (or deterministically by the import) |
| `date` | date not null | Local training date |
| `started_at` / `finished_at` | timestamptz | `finished_at` null = in progress or abandoned |
| `day` | text | `'A'` / `'B'`; null for imported sessions that can't be classified |
| `program` | text | Program version id from `heavy-program`, e.g. `'gslp-v1'`; `'hevy'` for imports |
| `note` | text not null default `''` | For imports: the Hevy workout title (`Day A/C` / `Day B`) |
| `source` | text not null default `'app'` | `'app'` or `'hevy'` |
| `timestamp`, `updated_at` | timestamptz | Same conventions as the other tables (the `updated_at` trigger drives incremental sync) |

### `heavy_sets`: one row per set

| Column | Type | Notes |
|---|---|---|
| `id` | uuid pk | |
| `session_id` | uuid not null | No foreign-key constraint: offline pushes can arrive out of order. The app deletes a session's sets when it deletes the session. |
| `date` | date not null | Copied from the session so a query needs no join |
| `exercise` | text not null | The specific movement, kebab-case and stable: `box-squat`, `back-squat-overcoming`, `squat-assisted-full-depth`, `bench`, `seated-press`, `standing-press`, `deadlift`, `chin-up`, ... Variants are separate exercises. |
| `lift` | text not null | Family, for "all squats": `squat`, `bench`, `press`, `deadlift`, `row`, `chin`, `accessory` |
| `position` | int not null | Order within the session (exercise order, then set order) |
| `kind` | text not null | `warmup`, `work`, `amrap` (`check` constraint) |
| `weight_kg` | numeric(6,2) | Total load including the bar. Null for band-assisted sets. For bodyweight moves without a band, the added load (0 = bodyweight). |
| `band` | text | Assistance band for chin-ups, using the setups in `HEAVY_PROGRAM.bands`, most assist first: `Purple + Orange + Red`, `Purple + Orange`, `Purple + Red`, `Purple`, `Orange`, `Red`. Null = no band. The band's weight is never calculated. |
| `reps` | int | |
| `ring_height_cm` | int | Ring height for ring inverted rows, in cm, using the same scale and 5 cm steps as easy strength's ring push-ups. Lower = harder. Null when not recorded. |
| `ring_feet_cm` | int | Ring inverted rows: heels, cm back along the floor from the point directly under the rings (negative = past it). Closer = harder. Null when not recorded. Added by `supabase/ring_feet.sql`, which stamps 63 cm on the rows logged at 65 cm. `training_log.feet_cm` shows it (and ring push-ups' `workouts.pushup_feet`). |
| `box_height_cm` | int | Box squats only: box height in cm. Lower = harder. Null when not recorded. Added by `supabase/heavy_box_height.sql`, which also stamps 64 cm on every earlier box squat (Hevy and app; all were at 64 cm). `training_log.height_cm` shows ring or box height. |
| `double_jump` | boolean | AMRAP sets only: whether the 10+ rep double jump was taken. Null = the program's default for that lift. Added by `supabase/heavy_double_jump.sql` (Task 7). |
| `seconds` | int | For timed or isometric sets. Overcoming back squat: one row per push, seconds only. |
| `target_weight_kg`, `target_reps` | numeric(6,2), int | What the program asked for. Null for imports. Lets Claude spot overrides and missed reps. |
| `note` | text not null default `''` | |
| `timestamp`, `updated_at` | timestamptz | Set when logged |

Every column of both tables gets a `comment on column` in plain English.

### `training_log` view (read-only)

One row per set across all programs:

`program` (`heavy` / `easy` / `calf`) · `date` · `logged_at` · `exercise` · `variant` · `side` (`L` / `R` / null) · `kind` · `set_no` · `reps` · `seconds` · `weight_kg` · `height_cm` · `e1rm_kg` · `note`

(`logged_at` and `height_cm` were added during Task 1. `height_cm` holds the ring height, or the calf sit-to-stand seat height.)

- **heavy:** straight from `heavy_sets`, with `band` as `variant`. `e1rm_kg = weight_kg × (1 + min(reps, 12) / 30)` (Epley, counting at most 12 reps) for `work` and `amrap` sets with a weight; null otherwise, including band-assisted sets. The cap (2026-12-04) scores long AMRAPs conservatively, where Epley overestimates, without a jump at 12 reps: 34 × 15 → 47.6 kg.
- **easy:** unpivots `workouts` over the exercise keys (`chinup`, `pushup`, `deadbug`, `burpee`, `splitsquat`, `stepup`), one row per exercise per log at the granularity stored today. Band and ring height go into `variant`.
- **calf:** unnests each jsonb set column of `calf_rehab` with its ordinal, with `side` taken from the `_left` / `_right` suffix.

`security_invoker = true`, so it follows the base tables' RLS.

## Sync integration

- Add `heavySessions` and `heavySets` to `SYNC_TABLES`, **sessions before sets**, each with its own cache key, `build…Fields`, and `normalize…` in the existing pattern.
- Edits use `markPending`; deletes use `queueDelete`. Deleting a session also queues its sets.
- The first load after this ships does a full fetch of the two new tables. Existing tables keep their incremental sync.

## Commands

No build step. Check locally by opening `index.html` through Playwright with Supabase mocked or aborted. Run the SQL in the Supabase SQL editor.

## Project structure

- `supabase/heavy.sql`: tables, RLS policy (same as `checkins`), `updated_at` triggers, comments, indexes on (`date`) and (`exercise`, `date`)
- `supabase/training_log.sql`: the view (separate, so it can be re-run with `create or replace` when an easy-strength or calf exercise is added)
- `index.html`: sync wiring only. No UI in this module.

## Code style

Match the existing code, e.g.:

```js
function buildHeavySetFields(s) {
  return {
    session_id: s.sessionId, date: dateOrNull(s.date), exercise: s.exercise, lift: s.lift,
    position: intOrNull(s.position), kind: s.kind, weight_kg: numOrNull(s.weightKg),
    reps: intOrNull(s.reps), seconds: intOrNull(s.seconds), note: s.note || '',
    target_weight_kg: numOrNull(s.targetWeightKg), target_reps: intOrNull(s.targetReps),
    timestamp: tsOrNull(s.timestamp),
  };
}
```

## Testing strategy

- Playwright script (scratchpad, not committed): with Supabase routes mocked, create a session and three sets offline. Check that they persist across a reload, that the push body has the right columns, and that sessions are pushed before sets.
- SQL: after running it, `select * from training_log order by date desc limit 50` returns rows for all three programs, and the column count matches the spec.

## Boundaries

- **Always:** bump `CACHE` in `sw.js`; keep existing tables and caches untouched; keep exercise ids stable once data exists.
- **Ask first:** this module needs SQL, so push to the working branch, give the SQL, and merge only after it has been run.
- **Never:** alter or delete rows in `workouts`, `calf_rehab`, `targets` or `checkins`; add a foreign key that can reject an offline push.

## Success criteria

1. `heavy.sql` and `training_log.sql` run cleanly on the live project and can be re-run safely (`if not exists` / `create or replace`).
2. A session and its sets logged offline appear in Supabase after reconnecting, with the correct columns.
3. Existing easy strength and calf logging and sync behave exactly as before.
4. `training_log` returns rows for heavy, easy and calf, and no column is null where its source has a value.

## Out of scope (deferred)

- Any heavy-training UI (`heavy-session`).
- The Hevy import (`hevy-import`).
- An exercise catalogue table. Exercise ids live in code (`heavy-program`); a table could come later if Claude needs labels.

## Resolved

0. **Inverted rows are done on rings (added 2026-12-03):** a nullable `ring_height_cm` column, the same scale as easy strength's ring push-ups.

1. **Chin-ups:** band-assisted, so they're recorded by band name with no weight. Bands come from the existing chin-up band list.
2. **Overcoming back squats:** seconds per push is enough.
