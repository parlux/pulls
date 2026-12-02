-- Chin-up plan (from 2026-12-02): which band an assisted chin-up set used (e.g. Purple + Orange, Purple + Red, Purple, Orange, Red).
-- Run once in the Supabase SQL editor BEFORE logging with the new version of the app:
-- until this column exists, new workout sets stay on the device and keep retrying.
alter table public.workouts
  add column if not exists chinup_band text;
