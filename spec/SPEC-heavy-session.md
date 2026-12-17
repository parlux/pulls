# Spec: heavy-session — V1

Status: approved 2026-12-03 · Map: [capability-map.md](capability-map.md) · Uses: [SPEC-heavy-program.md](SPEC-heavy-program.md), [SPEC-heavy-data.md](SPEC-heavy-data.md) · Mock-ups: https://claude.ai/artifact/MrjtBqgM22xRc5N59uHc8V (bottom section)

## Objective

The screen I use at the gym. It shows the next set with the plates already worked out, I lift, tap once, rest, and repeat. No decisions unless I want to make one. It replaces Hevy for heavy days.

## Entry point (until `today-redesign`)

A **Heavy** card at the top of the current Today page: "Day: Seated press 14 · Box squat 34 · Chin-ups", plus a **Start** button.
- If a session is already in progress, the button says **Resume**.
- `today-redesign` later moves this into the *Up next* card, and the session screen itself doesn't change.

## The session screen (full screen, above the tab bar)

**Header:** back, then the exercise position (e.g. `1 / 3`), then the elapsed time.

**Body:** one exercise at a time, in program order (upper → lower → pull), each with this set list:
- Warm-ups from `heavy-program`. Squat days start with **assisted full-depth squats ×5** and **overcoming back squats 3 × 6 s**.
- Working sets with their targets.
- Logged sets are shown dimmed with a tick, and the **current set** is highlighted.

**Current set panel:**
- **Barbell sets:** weight, then a **plate diagram for one side** plus a text list (e.g. "Each side: 10 · 2.5 · 0.5"). If the weight can't be loaded, it says so and offers the nearest weight that can.
- **Chin-ups:** band pills (`CHINUP_BANDS`), defaulting to the band I used last time.
- **Inverted row (rings):** ring height in cm (±5 cm) and heel distance in cm (±5 cm): heels measured back along the floor from the point directly under the rings, closer is harder. The first time, or when the last session has no heel distance, it asks for both (65 cm and 63 cm to start).
- **Timed sets** (overcoming back squat): opens the existing full-screen **hold timer** (tap to start, tap to stop), which logs the seconds.

**Log button:** one big button.
- **Fixed-rep sets** (warm-ups, the first two work sets): "Done · 5 reps". A −/+ stepper sits beside it for when I fall short.
- **Rep-range sets** (chin-ups and rows, 6–8 to failure): a rep picker.
- **AMRAP sets:** a rep grid (1–20+). On barbell lifts, the fewest reps that would beat the lift's best e1RM at today's weight is outlined on the grid, with "New e1RM best at 6 reps · best 30.8 kg" above it. Hidden in a lift's first session and when it would take more than 12 reps (the e1RM cap), e.g. after a reset. Added 2026-12-06. **Update 2026-12-17:** two chase cards sit above the grid instead of the line. **Rep max · 26 kg** (blue): one more than the most reps done at this weight or heavier (at this box or lower for box squats), with "best 5 · 17 Dec", "best 7 @ 27.5" when the record was heavier, or "Any reps · first time at 26 kg+". **e1RM best** (amber): as before. Each target is ringed on the grid in its colour, tagged RM / e1; one button gets both rings when they match. The history sheet adds a **Rep maxes** table: best reps at each weight that beats every heavier weight, with its e1RM and date, the latest day's marked NEW. Logging shows the result:
  - "Next box squat: 35 kg (+1)", or "Reset: 36 kg", or
  - on 10+ reps, the **double jump** toggle with the program's default.

Logging saves straight away, even offline, through the existing sync. The session row is created at the first logged set.

## Rest

A **count-up** timer starts when a set is logged and shows under the current set:
- "Ready" cue at **3:00** after a work or AMRAP set of a barbell lift, **2:00** after anything else (warm-ups, chin-ups, rows). Changed 2026-12-03.
- Highlighted after **6:00**
- A **chime** (and vibration where supported) at ready, and a different one at 6:00. Once each per set, only if the screen is open as the cue passes (iOS pauses a locked or backgrounded page; reopening later doesn't play missed chimes). Added 2026-12-06.
- No auto-advance

If the screen is left open, it keeps counting.

## In-session changes

| Action | Effect |
|---|---|
| **Change weight** | Sets today's working weight for this lift. Warm-ups that haven't been done are recalculated. The weight actually lifted is what carries forward (per heavy-program). |
| **Swap lift** | Pick an alternative in the same family: seated ↔ standing press, box ↔ back squat. The alternative uses its own history and target, and asks for a weight if it has none. |
| **Skip** | Skip this set, or the rest of this exercise. Nothing is logged for skipped sets, and an untouched lift keeps its target for next time. |
| **Edit a logged set** | Tap it to change the reps, weight, band, ring height or heel distance, or to delete it. |

## Finishing

**Finish** sets `finished_at` and shows a summary: each lift's working sets, AMRAP reps, and what's next for each lift (the same calculation as Today's card). There's an optional session note.

- **Leaving without finishing:** the session stays in progress, and reopening the app shows **Resume**. After **1 hour with no set logged**, it finishes automatically, with `finished_at` set to the time of its last logged set. The check runs on launch and while the app is open.
- **Discard:** deletes the session, and asks for confirmation first in the app.

## Lift history and new bests

- **History:** tapping the lift header opens that exercise's history (variants kept apart): best e1RM and heaviest weight with their dates, an e1RM line over the last 12 sessions (resets in red), and the last 5 sessions' work sets, with box height and resets marked. Chin-ups and rows show reps with band or height.
- **New bests:** a logged work or last set that beats every earlier set of that exercise gets a chip: **E1RM PR** (main) or **KG PR** (weight only). A set with more reps than any earlier set at its weight or heavier also gets a blue **REP PR** chip and "Rep max at 26 kg: 10 reps (+5)" (added 2026-12-17; not when nothing that heavy was done before, which is a KG PR). The panel shows "New best e1RM: 69.7 kg (+4.7)" and/or "Heaviest yet: 51 kg (+1)" until the next set, and the finish summary lists each lift's bests. Warm-ups, chin-ups and rows don't count, and an exercise's first session sets none. No sound.
- e1RM is Epley with reps capped at 12 (`e1rm`, `liftStats`, `liftPRs` in the program section, shared with Stats).

## Screen

The screen stays awake while a session is open (Wake Lock API, silently ignored where unsupported).

## Commands, structure, style

Same as the other modules: everything goes in `index.html`, using the existing sheet, pill, stepper and hold-timer components and the app's tokens. No new dependencies. Bump `CACHE` in `sw.js`.

## Testing strategy

A Playwright script (scratchpad), at phone size, with Supabase mocked:
1. Load the imported fixture history. Today's Heavy card shows press 14 → box squat 34 → chin-ups.
2. Run a full squat-day session: warm-ups, the hold timer for the overcoming squats, work sets, and AMRAP 11. Check the logged rows (kinds, weights, positions) and the next target of 35.
3. Reload mid-session: it resumes on the right set. Go offline, log a set, come back online: it syncs.
4. Change weight, swap, skip and edit each produce the rows I'd expect.
5. Take screenshots of each state for me to look over.

## Boundaries

- **Always:** keep logging to one tap for planned sets; keep every action working offline.
- **Ask first:** sounds, notifications or vibration; anything that changes logged history on its own other than the 1-hour auto-finish.
- **Never:** block logging on sync; lose an in-progress session on reload.

## Success criteria

1. A whole session can be done using only the log button. Everything is offline-safe.
2. Plates are shown for every barbell set and are correct for my plates.
3. Reload or close mid-session loses nothing.
4. After an AMRAP set I can see the next weight before I leave the lift.
5. Swap, change weight, skip and edit all work and are reflected in the next target.

## Out of scope (deferred)

- Notifications for rest (a chime on a locked phone).
- Apple Health or other exports.
- A plate setup that changes per lift.
- Editing past sessions outside the session screen (`stats` will cover history).

## Resolved (2026-12-03)

1. A session finishes automatically after 1 hour with no set logged.
2. Warm-ups are logged with one tap per set.
3. Inverted rows are done on rings, so they're tracked by ring height and heel distance in cm (added 2026-12-07: the rings stay at a fixed height and the feet move).
