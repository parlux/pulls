-- Block 4 calf rehab (from 2026-12-03): per-set columns for the new exercises.
-- Run once in the Supabase SQL editor. Each column holds a jsonb array of sets.
-- Seated single-leg raises, sit to stands and toe push-ups reuse the Block 3 columns.
alter table public.calf_rehab
  add column if not exists pogo                jsonb,  -- [{reps}]
  add column if not exists weight_shift_hold   jsonb,  -- [{seconds}]
  add column if not exists elevated_raise_left jsonb;  -- [{reps}]
