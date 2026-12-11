-- Mixed-band chin-ups (from 2026-12-14): both segments of a mixed set, lead first.
-- Run once in the Supabase SQL editor BEFORE logging with the new app version:
-- until this column exists, new workout sets stay on the device and keep retrying.
-- Additive and nullable: existing rows are untouched (null = not a mixed set).
-- Then re-run training_log.sql so the view shows the segments.
alter table public.workouts
  add column if not exists chinup_mix jsonb;

comment on column public.workouts.chinup_mix is
  'Mixed-band chin-up set: ordered segments, lead first, e.g. [{"band":"Purple","reps":2},{"band":"Purple + Red","reps":3}]. band null = unassisted. chinup_band holds the tail band and chinup_reps the total. Null for every non-mixed set.';
