# Spec: away — V1

Status: draft 2026-12-20, awaiting approval

## Objective

When I travel, I enter the dates in the app, and the programs adjust on their own: nothing is due while I'm away, and heavy training comes back at a lighter weight and builds back to where I left off. I don't exercise at all while away.

First use: away **Sun 27 Dec 2026 → Tue 12 Jan 2027**.

## Evidence it's based on

- **Strength holds for about 2–3 weeks off**, then drops more the longer the break ([Bosquet et al. 2013, meta-analysis of 103 studies](https://pubmed.ncbi.nlm.nih.gov/23347054/); [Examine summary](https://examine.com/research-feed/study/9g2Em0/)).
- **Strength comes back fast once training restarts**: a 10-week break in the middle of 20 weeks of training barely changed the end result, and pre-break levels came back within about 5 weeks ([Halonen et al., University of Jyväskylä](https://www.jyu.fi/en/news/breaks-in-resistance-training-do-not-impair-long-term-development-in-strength-and-muscle-size)).
- **No study gives a percentage to cut the load by on return.** The advice is to start a bit lighter and build back faster than normal progression ([NPR, with exercise physiologists](https://www.npr.org/sections/shots-health-news/2024/11/25/nx-s1-5197829/muscle-memory-weight-lifting-lost-strength)). The tiers below are that advice, with GreySkull's own 10% reset as the first step.
- **No taper before leaving.** Tapers are for peaking before a competition. Before a break, the best thing is to train normally up to the day I leave.

## Away dates (new data)

A new Supabase table, `away_periods`, synced like the others (`supabase/away.sql`, which needs running before merging):

| Column | Type | Notes |
|---|---|---|
| `id` | uuid pk | Made on the device |
| `start_date` / `end_date` | date not null | Both days are away (`end_date >= start_date`) |
| `note` | text not null default `''` | Optional, e.g. "Christmas" |
| `timestamp`, `updated_at` | timestamptz | Same conventions as the other tables |

It's added to `SYNC_TABLES` with a cache, a field builder and deletes, like `checkins`.

**In the app:** the header menu gets **Away dates**. It opens a sheet listing trips (current and upcoming first, then past), with **Add trip**: from, to and an optional note. Tap a trip to change or delete it. Overlapping trips are allowed and merge into one when the app works out away days.

## What changes

### Today

- **While away:** one card, "Away · back Tue 12 Jan", in place of Up next. Heavy and easy strength aren't due. Calf still shows as normal (see below). The program rows are collapsed under the card if I want to log something anyway.
- **In the week before a trip:** a small line under the header, "Away from Sun 27 Dec".
- **First heavy session back:** the Heavy card says "Back after 19 days off: weights at 90%, building back up".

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

The session's lift summary shows the target during the build-up, e.g. "Box squat 32 kg · back to 36".

### Easy strength

- **While away:** nothing is due, and there's no maintenance dose.
- **On return:** the same targets and versions. The bump count (7 days + 3 sessions) restarts from the day after the trip ends, so away days don't count toward a bump.

### Calf

**No changes.** Days with nothing logged while away show as **missed** (red, streak broken), as now. I'm sorting out a holiday plan with my physio separately.

## For the first trip

Away Sun 27 Dec – Tue 12 Jan. Heavy is due again on Wed 13 Jan. With the last session on Wed 23 or Fri 25 Dec, that's 19–21 days off, so the first session back is at 90%, and each lift builds back over two or three sessions.

## Testing

- `tests/program.test.js`: each gap tier (14 / 15 / 28 / 29 days); the build-up doubles and caps at the pre-break weight; a failed session in the build-up resets as normal; bands and ring heels step back; the rotation is unchanged.
- `tests/today.test.js`: the Away card while away, heavy and easy not due, calf unchanged; the line before a trip; the return note on the Heavy card.
- `tests/sync.test.js`: `away_periods` rows push, survive a reload and delete; push bodies for the other tables are unchanged.
- Easy strength: the bump count starts from the day after a trip.

## Out of scope

- Any change to calf.
- A maintenance or travel program (I won't be training).
- Shading away periods on Stats charts (could come later).
- Changing increments or targets outside the return.

## Shipping

Needs `supabase/away.sql` run first, and counts as a major change, so: spec approval → build on the working branch → screenshots and the SQL to you → merge once you've run it.
