-- Heavy training: box height for box squats (2026-12-04). Run, then re-run training_log.sql.
-- Null = not recorded; the app treats an unrecorded box squat as the starting height (64 cm).
alter table public.heavy_sets add column if not exists box_height_cm int;
comment on column public.heavy_sets.box_height_cm is 'Box squats only: box height in cm; lower is harder. Null = not recorded.';

-- Box squats logged in the app before this column existed were all at 64 cm
update public.heavy_sets set box_height_cm = 64
where exercise = 'box-squat' and box_height_cm is null
  and session_id in (select id from public.heavy_sessions where source = 'app');
