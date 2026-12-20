# Spec: away — V1

Status: approved 2026-12-20; built 2026-12-20 (away dates stored in `checkins`, not a new table)

## Objective

When I travel, I enter the dates in the app, and the programs adjust on their own: nothing is due while I'm away, and heavy training comes back at a lighter weight and builds back to where I left off. I don't exercise at all while away.

First use: away **Sun 27 Dec 2026 → Tue 12 Jan 2027**.

## Evidence it's based on

- **Strength holds for about 2–3 weeks off**, then drops more the longer the break ([Bosquet et al. 2013, meta-analysis of 103 studies](https://pubmed.ncbi.nlm.nih.gov/23347054/); [Examine summary](https://examine.com/research-feed/study/9g2Em0/)).
- **Strength comes back fast once training restarts**: a 10-week break in the middle of 20 weeks of training barely changed the end result, and pre-break levels came back within about 5 weeks ([Halonen et al., University of Jyväskylä](https://www.jyu.fi/en/news/breaks-in-resistance-training-do-not-impair-long-term-development-in-strength-and-muscle-size)).
- **No study gives a percentage to cut the load by on return.** The advice is to start a bit lighter and build back faster than normal progression ([NPR, with exercise physiologists](https://www.npr.org/sections/shots-health-news/2024/11/25/nx-s1-5197829/muscle-memory-weight-lifting-lost-strength)). The tiers below are that advice, with GreySkull's own 10% reset as the first step.
- **No taper before leaving.** Tapers are for peaking before a competition. Before a break, the best thing is to train normally up to the day I leave.

## Away dates

Stored as `checkins` rows, the same way the band setup and ring heel distance are, so **no new table or SQL**:

| Field | Value |
|---|---|
| `habit` | `'away'` |
| `date` | First day away |
| `note` | Last day away, then an optional note: `2027-01-12 Christmas` |

Both days are away. Trips that overlap or touch merge into one.

**In the app:** the header menu gets **Away dates** (it shows the next or current trip). It opens a dialog listing trips (current and upcoming first, then past), with a form to add one: from, to (last day away) and an optional note. Tap a trip to change or delete it.

## What changes

### Today

- **While away:** an **Away** card at the top, "Until Tue 12 Jan · heavy and easy strength are paused". The Easy and Heavy rows show a dashed **AWAY** ring and "Paused while away" (still tappable, to log anyway). Calf shows as normal (see below).
- **In the week before a trip:** a small line under the header, "Away from Sun 27 Dec".
- **First heavy session back:** the Heavy row says "Back after 21 days off · weights at 90%", then "Building back up after the break" until every lift is back.

### Heavy

What sets the return weights is the **actual gap since the last heavy session**, not the away dates. So it's right if I skip the last session before leaving or come back late, and it also works for a gap with no trip (being ill). The away dates only stop heavy showing as due.

| Days since the last heavy session | First session back | Chin-ups / ring rows |
|---|---|---|
| 14 or fewer | Normal next weight (no change) | Normal |
| 15–28 | **90%** of the weight I'd have lifted next, rounded down to an even kg (the program's reset rule) | One band more assist / heels one step (5 cm) further back |
| Over 28 | **80%**, rounded the same way | Two steps |

**Building back up (5+ lifts):** after a successful return session, the increment is doubled (+2 kg on upper lifts and box squat, +4 kg on deadlift). Each step is capped at the weight I'd have lifted next before the break. Once a lift reaches that weight, normal GreySkull carries on. A failed session during the build-up resets as normal and ends the build-up. The box height doesn't change.

All of this is worked out from history, as now (`nextTarget` gets today's date so the card before the first session back is right). Nothing about the build-up is stored.

The A/B rotation carries on in session order, as now.

In the session, the lift header shows the target during the build-up, e.g. "Bench · 32 kg · back to 37", and the line after the last set says "Next bench: 34 kg (+2) · back to 37".

### Easy strength

- **While away:** nothing is due, and there's no maintenance dose.
- **On return:** the same targets and versions. The bump count (7 days + 3 sessions) restarts from the day after the trip ends, so away days don't count toward a bump.

### Calf

**No changes.** Days with nothing logged while away show as **missed** (red, streak broken), as now. I'm sorting out a holiday plan with my physio separately.

## For the first trip

Away Sun 27 Dec – Tue 12 Jan. Heavy is due again on Wed 13 Jan. With the last session on Wed 23 or Fri 25 Dec, that's 19–21 days off, so the first session back is at 90%, and each lift builds back over two or three sessions.

## Testing

- `tests/program.test.js`: each gap tier (14 / 15 / 28 / 29 days); the build-up doubles and caps at the pre-break weight; a failed session in the build-up resets as normal; bands and ring heels step back; the rotation is unchanged.
- `tests/away.test.js`: adding (and refusing a last day before the first), changing and deleting a trip, and what's pushed; Today before, during and after a trip; the comeback line and the session header; the easy-strength bump count starting from the day after a trip.
- Tests with old heavy fixtures (`heavy-card`, `session`, `chin-bands`) switch the comeback off, since they run on today's date.

## Out of scope

- Any change to calf.
- A maintenance or travel program (I won't be training).
- Shading away periods on Stats charts (could come later).
- Changing increments or targets outside the return.

## Shipping

No SQL. It's a major change, so screenshots go to me before merging.
