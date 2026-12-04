# Spec: today-redesign — V3

Status: V3 approved 2026-12-04 · Map: [capability-map.md](capability-map.md) · Mock-ups: V1 https://claude.ai/artifact/MrjtBqgM22xRc5N59uHc8V (Option C), V2 https://claude.ai/artifact/13h3MLmaQ8zgWWBLqQLMQa (Option A), V3 https://claude.ai/artifact/XkbANLpW1H1DmnwRTdVL7M (Option B, stacked rings)

## V3: stacked rings (2026-12-04)

V2's tiles said what to do next, which isn't wanted: training is ad hoc. V3 keeps only simplicity and rings.

```
FRIDAY 4 DEC
┌──────────────────────────────────────┐
│ (2/6)  CALF                          │
│        2 of 6 exercises              │
├──────────────────────────────────────┤
│ (4/10) EASY                          │
│        4 of 10 sets                  │
├──────────────────────────────────────┤
│ (0/8)  HEAVY                         │
│        0 of 8 sets                   │
└──────────────────────────────────────┘
```

- **Rows, fixed order:** calf, easy strength, heavy. Each is one full-width row: a ring in the program's colour (calf amber, easy blue, heavy red), the name, and a plain count. No next exercise, targets, lift weights or START buttons.
- **Ring:** progress over a faint track in the same colour; green with ✓ when closed ("All done", heavy "Done today"). A heavy session in progress reads "x of y sets · in progress".
- **Nothing due:** the row is dashed with a dashed ring holding a word: calf "OFF" ("Off day"), heavy the next lifting day, e.g. "MON" ("Next lift day: Mon"). Heavy can still be opened, so a session can move days.
- **Tapping a row** opens it as before: calf and easy their program pages, heavy the session screen (which shows the lifts and weights).
- The date sits above the rows; "ALL DONE TODAY ✓" shows when everything due is closed.
- The heavy preview card (lifts, weights, why) is gone from Today.

---

# V2 (superseded layout)

## V2: equal tiles (2026-12-03)

V1's single *Up next* card made one program look like the one to do and muted the rest. Training is ad hoc (push-ups when you feel like it, a calf set when you feel like it), so V2 gives every program equal weight.

```
GREYSKULL                                   ⋯
┌─ CALF ──────── (2/6) ┐ ┌─ EASY ─────── (3/10) ┐
│ Weight-shift holds   │ │ Push Ups              │
│ 6×10s · Loaded       │ │ 3 × 8                 │
│       CONTINUE       │ │       CONTINUE        │
└──────────────────────┘ └───────────────────────┘
┌─ HEAVY · SQUAT DAY ─────────────────────── (0/8) ┐
│ Bench 36 kg · Box squat 51 kg · Ring rows 60 cm   │  (the existing heavy card)
│                    START                          │
└───────────────────────────────────────────────────┘
```

- **Tiles, fixed positions:** calf and easy strength side by side at the same size, heavy full width below. No *Up next*, *Also today*, *Done* or *Not today* sections, and tiles never move.
- **Each tile:** name, a progress ring (calf exercises, easy sets, heavy sets), the next exercise and its target, and START / CONTINUE. Tapping anywhere on a tile opens it as before (program page, or the heavy session screen).
- **Finished or not today:** the tile stays in place, dashed and dimmed, with no button and a green ✓ ring when done. Calf off day reads "Off day"; heavy on a non-lifting day reads "Next Fri · …" and can still be started.
- **Heavy card:** no last-session date; the ring shows progress.
- **All done:** "ALL DONE TODAY ✓" shows above the tiles.
- Everything else in V1 (header menu, program pages, lifting days, logging) is unchanged. The V1 layout below is kept for history.

---

# V1 (superseded layout)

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
