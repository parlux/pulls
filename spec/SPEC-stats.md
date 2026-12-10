# Spec: stats — V1

Status: approved 2026-12-03 · Map: [capability-map.md](capability-map.md) · Mock-ups: https://claude.ai/artifact/MrjtBqgM22xRc5N59uHc8V (Option B, Stats tab)

## Objective

One **Stats** tab replaces Progress and History, with a program filter at the top: **Daily · Calf · Lift**. It adds heavy-training charts with e1RM as the main measure. The tab bar becomes **Today · Stats**.

> **Update 2026-12-04:** the History section is removed. Fixing a mistake moved to where it's logged: the Easy log sheet lists today's sets (S1, S2 …); tap one to change its reps or version, or remove it, with an Undo bar after logging, changing or removing a set. Calf already worked this way in its set sheet (any day). Each filter keeps its CSV button at the bottom of Stats. Only today's daily sets can be changed; the per-day "change version" sheet is gone. Lift history lives in the heavy session's lift sheet. The sections below are kept as the original design.

> **Update 2026-12-09:** Lift gets a **Sessions** list under its charts: every heavy session, newest first (10 at a time, *Show more*), with each lift's work sets, box height, new bests and resets. Tap a session for its warm-ups, squat prep and note. On Today, a finished heavy row shows that session's lifts under it; tapping them opens Stats → Lift with that session open.

> **Update 2026-12-10:** Box squat depth counts. A new best e1RM or heaviest weight only has to beat sets at the same box or lower (a set at a new lowest box is judged against everything, all of it easier), and says "at 62 cm" when it's a best only at that depth; the first set at a lower box is a **Lowest box yet** best (DEPTH PR chip). The rep target on the last set uses the same rule. Box squat also shows an e1RM adjusted to the starting box (64 cm), each cm lower counting 1.5% more (`box.adjPctPerCm`): a **Best at 64 cm equiv.** and a **Lowest box** tile, a dotted adjusted line once the box has moved, and the chart shaded by box height. The lift sheet's sparkline marks box changes. Raw e1RM and the box progression rule (goal 65, −2 cm, −10%) are unchanged.

## Structure

`Stats` → segmented filter **Daily | Calf | Lift** (the last choice is remembered on this device), then two sections under that filter: **Progress** (charts) and **History** (the log list). An `All` option in the History section keeps today's combined list.

| Filter | Progress (moved as-is) | History (moved as-is) |
|---|---|---|
| Daily | Athleticism rank card, exercise pills, range strip, focus charts | Workouts list + Workouts CSV (day tags removed, see today-redesign) |
| Calf | Block timeline (existing calf progress) | Calf list + Calf CSV |
| Lift | **new**, below | **new**, below |

The existing "View progress ›" link in the log sheet opens Stats with the right filter and exercise.

## Lift: Progress (new)

- **Lift pills:** box squat, deadlift, bench, seated press, plus older variants (back squat, standing press, goblet squat), chin-up and inverted row. Each variant is its own chart; there's no merging.
- **Range strip:** 1M / 3M / 6M / All, the same control as today.
- **Main chart (barbell lifts):**
  - **e1RM per session**: Epley, `weight × (1 + min(reps, 12) / 30)` (at most 12 reps counted), using the session's best `work` or `amrap` set. Shown as a line with the latest value highlighted.
  - The **top working weight** as a second, fainter line.
  - **Reset** sessions are marked with a small notch.
- **Headline:** the latest e1RM, the best e1RM, and the change over the chosen range in kg (e.g. "e1RM 41.8 kg · best 42.6 · +6.2 kg over 3M").
- **Chin-up and inverted row:** no e1RM. They show reps per session (the best set), with band or ring-height changes marked.
- **Where e1RM comes from:** computed in the app from `heavy_sets`, the same formula as the `training_log` view, so Claude and the app agree.

## Lift: History (new)

One card per session, newest first:
- Date and `A/C`-style label (or the Hevy title for imports)
- For each lift: the working sets (`36 × 5, 5, 8`), with warm-ups folded away
- The note
- Tapping a card expands every set

**Export:** a **Lift CSV** with one row per set, in the same columns as `heavy_sets`.

## Testing strategy

A Playwright script with fixture data, imported history included:
- Screenshots of each filter's Progress and History.
- e1RM values for 3 known sessions are checked against hand-worked numbers (e.g. 33 × 11 → 45.1 kg).
- The log sheet's "View progress" link lands on the right chart.
- The CSV row count equals `heavy_sets`.

## Boundaries

- **Always:** move the existing Progress and History code unchanged where possible; bump `CACHE` in `sw.js`.
- **Ask first:** changing the Athleticism rank or the calf timeline.
- **Never:** change stored data.

## Success criteria

1. Everything in today's Progress and History tabs is still reachable from Stats.
2. The Lift charts show the e1RM trend for every barbell lift across Hevy and app history, continuous across the import boundary.
3. The tab bar has two tabs.

## Out of scope (deferred)

- A "% change over N months" headline (Claude answers that on request).
- Charts comparing programs (e.g. calf vs squat load). That's for V2, through Claude.

## Resolved (2026-12-03)

1. Two tabs: Today · Stats.
