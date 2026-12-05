-- Squat depth drill (Easy Strength, from 2026-12-05): back box squats on non-gym days.
-- Run once in the Supabase SQL editor BEFORE logging with the new version of the app:
-- until these columns exist, new workout sets stay on the device and keep retrying.
-- Then re-run training_log.sql so the drill shows in training_log.
alter table public.workouts
  add column if not exists squat_variant text,
  add column if not exists squat_sets    integer,
  add column if not exists squat_reps    integer,
  add column if not exists squat_box_cm  integer,
  add column if not exists squat_kg      numeric;

comment on column public.workouts.squat_variant is 'Squat depth drill: Broomstick or Bar.';
comment on column public.workouts.squat_box_cm  is 'Squat depth drill: box height in cm (the depth gauge; lower is deeper).';
comment on column public.workouts.squat_kg      is 'Squat depth drill: total load in kg incl. the 8 kg bar; null with a broomstick.';

-- The level, clean / grind ratings and the measured full-depth box height live in checkins (no schema change):
--   habit 'squat:level',  date = from when,    note = 'stage:box:kg', e.g. '1:46:', '3:42:9', 'done:42:20'
--   habit 'squat:rating', date = session date, note = 'clean' or 'grind'
--   habit 'squat:depth',  date = from when,    note = full-depth box height in cm
