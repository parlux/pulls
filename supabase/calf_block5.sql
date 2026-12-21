-- Block 5 calf rehab (from 2026-12-21): per-set columns for the new exercises.
-- Run once in the Supabase SQL editor. Each column holds a jsonb array of sets.
-- Seated single-leg raises, weight-shift holds, elevated raises, sit to stands and
-- toe push-ups reuse the Block 3 and 4 columns.
alter table public.calf_rehab
  add column if not exists plantarflex_left jsonb,  -- [{reps}]  warm-up
  add column if not exists eversion_left    jsonb,  -- [{reps}]  warm-up
  add column if not exists tandem_pogo      jsonb,  -- [{reps}]
  add column if not exists single_pogo_left jsonb;  -- [{reps}]
