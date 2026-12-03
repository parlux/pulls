# Spec: today-redesign — V1

Status: approved 2026-12-03 · Map: [capability-map.md](capability-map.md) · Mock-ups: https://claude.ai/artifact/MrjtBqgM22xRc5N59uHc8V (Option C)

## Objective

Make Today calm with three programs on it. One clear *Up next* item, the rest of the day as one line each, and finished items moved to the bottom. Nothing about how easy strength or calf work is logged changes. This is only about layout.

## Layout

```
GREYSKULL                               ⋯   ← menu: sync status / sign in, refresh
Up next      ┌───────────────────────────┐
             │ CALF REHAB · BLOCK 4 · D2 │  big card: what it is, the first exercise,
             │ Pogos 2×20 · then 5 more  │  how much is left, START / CONTINUE
             │          START            │
             └───────────────────────────┘
Also today   ○ Heavy · Day B   Bench 36 · Deadlift 46 · Rows   ›
             ○ Easy strength   2 of 5 · next Push ups          ›
Done         ● (finished programs, dimmed)
```

- **Fixed order:** **calf → heavy (on lifting days) → easy strength**. *Up next* is the first program in that order that isn't done today. The others go under *Also today* in the same order, and finished ones go to *Done*.
- **Heavy is due** on a lifting day (`HEAVY_PROGRAM.liftDays`, Mon/Wed/Fri) until a session is finished that day, then it's in *Done*. On other days it sits at the bottom under *Not today* ("Next Fri · …"), still tappable, because sessions move around with scheduling. A session in progress always shows. Which lifts come next still follows the order of past sessions, not the weekday. (Changed 2026-12-03: it was every day.)
- **Tapping a program:**
  - Calf and easy strength open their existing content on a **program page**: the current calf day head, week strip, exercise cards, and notes; or the easy-strength exercise cards and the "sets today" summary. A back arrow returns to Today.
  - Heavy opens the `heavy-session` screen.
- **Each line's progress** uses the existing measures: easy strength "x of 5 sets", calf "x of n exercises", heavy "x of 3 lifts", or the lifts due.
- **Header:** keeps the `GREYSKULL` title. Sync status and refresh move into a `⋯` menu. The menu shows the sync state as a coloured dot on the button, so an unsynced state is still visible at a glance.

## Removed

- **Day tags** (Office / Gym / Skate / Dig-MTB / Rest-WFH): the Today pills, History's "Tag a past day" input, and the tags shown on history cards are removed. **The existing `checkins` rows with `day:` habits are kept** and never deleted, so the data stays queryable.

## Unchanged

- The log sheet, calf set sheet, hold timer, rest float, and all logging and sync code.
- The calf day-stepping arrows (past and future days) live on the calf program page.

## Testing strategy

A Playwright script at phone size with fixture data, taking a screenshot of each state:
1. A day with nothing done (calf up next).
2. Calf done (heavy up next).
3. Calf and heavy done (easy strength up next).
4. Everything done.
5. A non-lifting day.

Also check: the program pages log sets exactly as before (same rows pushed), and back returns to Today with the state up to date.

## Boundaries

- **Always:** keep every existing element ID that logging code uses; bump `CACHE` in `sw.js`.
- **Ask first:** removing any existing feature (see open questions).
- **Never:** change how easy strength or calf are logged or stored.

## Success criteria

1. With all three programs due, Today fits on one phone screen without scrolling.
2. *Up next* always follows the fixed order and updates the moment something is finished.
3. Everything that can be logged today can still be logged, in at most one extra tap.

## Out of scope (deferred)

- Letting the app reorder programs on its own.
- Reminders or notifications.

## Resolved (2026-12-03)

1. Day tags are dropped from the UI, and their data is kept.
2. The header keeps `GREYSKULL`.
