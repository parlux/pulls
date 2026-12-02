-- Ring push-ups: the ring height (cm from the floor to the bottom of the ring) for each set.
-- Run in the Supabase SQL editor BEFORE logging with the new version of the app:
-- until this column exists, new workout sets stay on the device and keep retrying.
alter table public.workouts
  add column if not exists pushup_height integer;

-- Backfill: ring push-ups since mid-November were logged as Knee, all at 65 cm.
--
-- Step 1, check: every push-up set logged as Knee since 1 Nov, one line per day.
-- Find the first ring session and adjust the date in step 2 if it isn't 15 Nov.
select date, count(*) as sets, string_agg(pushup_reps::text, ', ' order by timestamp) as reps
from public.workouts
where pushup_variant = 'Knee' and date >= '2026-11-01'
group by date
order by date;

-- Step 2, backfill: relabel those sets as Rings at 65 cm. Only the push-up fields change.
update public.workouts
set pushup_variant = 'Rings', pushup_height = 65, updated_at = now()  -- so devices pick it up on their next sync
where pushup_variant = 'Knee'
  and date >= '2026-11-15';   -- first ring session
