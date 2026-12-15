-- Lateral heel-touch step-ups (2026-12-16): the step height and any weight held, per set.
-- Incline push-ups reuse workouts.pushup_height (the height of the surface the hands are on).
-- Run in the Supabase SQL editor BEFORE logging with the new version of the app (until these columns
-- exist, new workout sets stay on the device and keep retrying), then re-run training_log.sql.
alter table public.workouts add column if not exists stepup_height integer;
alter table public.workouts add column if not exists stepup_weight numeric;
comment on column public.workouts.stepup_height is 'Step-ups: step height in cm. Null = not recorded.';
comment on column public.workouts.stepup_weight is 'Step-ups: weight held in kg (0 = bodyweight). Null = not recorded.';
comment on column public.workouts.pushup_height is 'Push-ups: ring height (Rings) or the height of the surface under the hands (Incline), cm.';
