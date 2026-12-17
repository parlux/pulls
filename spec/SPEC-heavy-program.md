# Spec: heavy-program — V1

Status: approved 2026-12-03 · Map: [capability-map.md](capability-map.md) · Data: [SPEC-heavy-data.md](SPEC-heavy-data.md)

Reference: *Greyskull LP, 3rd edition* (Johnny Pain, 2017). The chapter and section citations below point to it. The book isn't committed, since it's copyrighted.

## Objective

Write my version of the GreySkull LP base program into the code, so the app can answer *"what do I lift today, and what's on the bar?"* from history alone. Nothing about where I am in the program is stored separately (see heavy-data, assumption 2). Program changes are code changes that Claude makes on request, including increments. The in-app overrides (swap, change weight, skip) belong to `heavy-session`.

## The program (`gslp-v1`)

### Rotation (Ch. 2 §1, Ch. 3)

Three sessions a week. The rotation follows **session order, not weekdays**: the book says the days don't matter as long as sessions ideally aren't on consecutive days and there's a two-day break somewhere in the week. A missed day therefore just moves everything back by one session.

| Track | Rule |
|---|---|
| Lower | Squat, deadlift, squat, then repeat. The book's day A / B / C are positions 1, 2, 3. |
| Upper | Bench and press alternate every session, separately from the lower track |
| Pull | Tied to the upper lift: **inverted rows with bench**, **chin-ups with seated press** |

Session order: **upper → lower → pull**. The upper lift comes first, as the book says (Ch. 2 §2).

### Lifts

| Lift id | Role | Working sets | Increment | Notes |
|---|---|---|---|---|
| `bench` | upper | 2×5, 1×5+ | 1 kg | |
| `seated-press` | upper | 2×5, 1×5+ | 1 kg | Replaced `standing-press`. The swap option keeps standing press with its own history. |
| `box-squat` | lower | 2×5, 1×5+ | 1 kg | Main squat |
| `deadlift` | lower | 1×5+ | 2 kg | Ch. 2 §3 |
| `chin-up` | pull | 2×6–8 | band ladder | Band-assisted (`CHINUP_BANDS`), Ch. 4 §1 |
| `inverted-row` | pull | 2×6–8 | ring height + heel distance | Ring inverted rows at bodyweight (Ch. 4 §1 gives 2×6–8 for rows) |

The `5+` set is taken to failure (Ch. 2 §3).

### Progression (Ch. 2 §4–5)

For the 5+ lifts (bench, press, squat, deadlift):
- **Success:** every working set reaches 5 reps. Next session = the weight just lifted + the increment.
- **Double jump:** offered when the last set reaches **10 or more** reps. The book leaves this to the lifter and says it matters most for pressing, whose best range is 6–10 reps; squats respond well to reps in the teens. Default: **on** for bench, press and squats (box and back; squats changed to on 2026-12-04 after a 15-rep AMRAP at 34 kg), **off** for deadlift. I can flip it on the AMRAP screen.
- **Reset:** any working set under 5 reps. Next session = 90% of the weight just used, **rounded down to an even kg** (the book's "next nearest 2 kilo increment").
- The weight actually lifted counts, so an in-session weight change carries forward.

For the 6–8 lifts (double progression, my own rule, since the book gives sets and reps only):
- **Inverted row (rings):** the rings stay at a fixed height and the heels move. Heel distance is cm back along the floor from the point directly under the rings (negative = past it). Both sets reach 8 → heels 5 cm closer (`rowFeetStepCm`, down to `rowFeetMinCm`), same ring height. Otherwise the position stays the same. A session with no heel distance recorded (Hevy, and app sessions before 2026-12-07 other than those backfilled) means asking for it. The app also shows the body angle at the top of the row (`ringAngle` in index.html: 200 cm anchor, 125 cm sternum height), comparable across ring heights; lower is harder.
- **Chin-up:** each set has its own band. Both sets reach 8 → each set moves to the next lighter band in `CHINUP_BANDS`. The **first set over 8** → that set alone moves to the next lighter band, so it's harder and lands back in 6–8; the second set keeps its band (added 2026-12-08). Otherwise every set keeps its band. Lighter than Red is no band. A band changed during a session carries to later sets that were planned on the same band.
  - From the book (weighted chin-ups, pp. 203–204): each set is taken to failure "between six and eight repetitions", the load can differ between sets ("reduce the weight used on the belt for the second set"), and once both sets make the range the lifter can "increase the weight used on one or both sets". It doesn't say what to do with a set over 8; making that set harder follows from "failure between six and eight". The book uses weighted chins, or V-handle pulldowns until 8 bodyweight chins, and advises against band-assisted pull-ups; bands are my choice.

**Starting point:** each lift's last logged working weight, from app or Hevy history, with the rules above applied. A lift with no history asks for a starting weight on its first session.

### Warm-ups (one standard ramp for every barbell lift; changed 2026-12-03)

**50% ×5 → 80% ×3** of the working weight, for bench, press, squat and deadlift alike. No fixed empty-bar set: "empty bar" in programs assumes a 20 kg bar, and the 8 kg bar here would be anywhere from 17% to 57% of the working weight. The bar is only the floor (a 50% step under 8 kg uses the bar). Rounded to the nearest loadable weight; a repeated step, or one at the working weight, is dropped.

Squat days also have their own prep, kept separate and done first: assisted full-depth squats ×5, then overcoming back squats 3 × 6 s pushes. Chin-ups and ring rows have no warm-up.

Why: the book's sample (bar ×10, ~43% ×5 ×2, ~71% ×5, ~87% ×3) is for a much heavier lifter and was too much light volume at these weights. Studies point to the heavier warm-up set (~80%) being what matters, with one lighter set before it (Ribeiro et al. 2020, PMID 32971729; Stronger by Science's warm-up review). Exact percentages are coaching convention, not settled.

### Box squat height (added 2026-12-04)

Box squats are tracked by box height as well as weight (`HEAVY_PROGRAM.lifts['box-squat'].box`):

- Start at **64 cm**. At a height, the usual rules apply: +1 kg after a successful session, reset after a miss (the box stays).
- A successful session whose best **e1RM reaches 50 kg** (Epley, best of the work sets, the AMRAP usually) lowers the box **2 cm** and drops the weight **10%** (rounded down to a whole kg): 42 kg × 5, 5, 6 at 64 cm (e1RM 50.4) → 37 kg at 62 cm. Then it climbs again. A failed session never lowers the box. (Changed 2026-12-06 from a 65 kg working weight: e1RM credits big AMRAPs, so the box comes down sooner. Goal lowered from 65 to 50 kg e1RM on 2026-12-17.)
- The height can be changed on any set in the session; it carries to the rest of the lift. Sets with no recorded height (e.g. from Hevy) count as 64 cm.
- Why 2 cm / 10%: about 7 sessions (3–4 weeks) per step, about 0.6 cm of depth a week. 20% was tried on paper and would have meant re-climbing weights already lifted.

### Equipment

- **Bar:** 8 kg, used for every barbell lift.
- **Plates (total owned):** 20 ×2, 10 ×2, 5 ×4, 2.5 ×2, 1.5 ×2, 0.5 ×4. That's per side 20, 10, 5, 5, 2.5, 1.5, 0.5, 0.5.
- **Loadable:** every 1 kg step from 8 to **98 kg**. The plate rule is largest plates first, the same on both sides.
- **Over 98 kg:** the app shows "can't load X kg with your plates" and offers the nearest weight you can load. The program still records the real target.

### Rest

A **count-up** timer starts when a set is logged:
- From 2:00 a subtle "ready" cue appears.
- After 6:00 it is highlighted.
- No forced countdown, since rest is 2–6 min depending on fatigue.

## Shape in code

The program is one plain data object, so a program change is a small, reviewable diff:

```js
const HEAVY_PROGRAM = {
  id: 'gslp-v1',
  barKg: 8,
  plates: [20, 10, 5, 5, 2.5, 1.5, 0.5, 0.5],   // per side
  tracks: {
    upper: ['bench', 'seated-press'],
    lower: ['box-squat', 'deadlift', 'box-squat'],
    pull:  { bench: 'inverted-row', 'seated-press': 'chin-up' },   // follows the upper lift
  },
  lifts: {
    'box-squat': { lift: 'squat', sets: '2x5,1x5+', incKg: 1, doubleOn10: true, warmup: 'squat' },
    // ...
  },
};
```

These pure functions take history and the program, and return data with no DOM:
- `nextSession(history)`: the three exercises, with targets, for the next session
- `nextTarget(liftId, history)`: the weight (or band) and sets
- `warmups(liftId, workKg)`: the warm-up sets
- `platesPerSide(kg)`: plates for each side
- `outcome(sets)`: success / reset / double

## Testing strategy

- A Node script (scratchpad, not committed) loads the pure functions from `index.html` and checks the book's worked examples:
  - The bench reset: 210 → 189 → rounded down.
  - The deadlift reset sequence.
  - The rotation across a missed session.
  - Plate maths for every 1 kg step from 8 to 98 kg.
  - Warm-ups for squat at 90 kg, bench at 50 kg and deadlift at 98 kg.
- Once `hevy-import` exists: `nextSession` on the real imported history gives the weights I'd expect for Monday.

## Boundaries

- **Always:** keep the program in `HEAVY_PROGRAM` and record its `id` on every session; keep lift ids stable; bump `CACHE` in `sw.js`.
- **Ask first:** changing the progression rules, or anything that would change past targets.
- **Never:** store program state that can drift from the history; change logged sets to "fix" progression.

## Success criteria

1. Given my history, the app gives the right next session: lower lift, upper lift, pull lift, weights and warm-ups.
2. The book's reset and progression examples pass as tests (scaled to kg).
3. Every target and warm-up can be loaded with my plates, or is flagged when it can't.
4. Changing an increment, or adding a lift, is a change to `HEAVY_PROGRAM` only.

## Out of scope (deferred)

- In-app program or increment editing (changes go through Claude).
- The book's plug-ins beyond chins and rows (curls, neck, conditioning, and so on).
- Bodyweight tracking, and weighted chin-ups once the bands run out (that becomes a program change when I get there).

## Resolved (2026-12-03)

1. Box squat increment: 1 kg.
2. Rows go with bench and chin-ups go with seated press, so the pull lift follows the upper lift.
3. Overcoming back squats: 3 × 6 s pushes.
4. Order as the book says: upper lift first, then squat or deadlift, then the pull lift.
5. Chin-ups are kept in both easy strength and heavy days. The two programs aren't linked.
