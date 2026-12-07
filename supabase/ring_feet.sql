-- Ring rows and ring push-ups: where the feet are, as well as the ring height (2026-12-07).
-- Feet = cm along the floor, back from the point directly under the rings (negative = past it):
-- heels for rows (closer is harder), toes for push-ups (further back is harder).
-- Run in the Supabase SQL editor BEFORE logging with the new version of the app (until these columns
-- exist, new sets stay on the device and keep retrying), then re-run training_log.sql.
alter table public.workouts add column if not exists pushup_feet integer;
alter table public.heavy_sets add column if not exists ring_feet_cm integer;
comment on column public.workouts.pushup_feet is 'Ring push-ups: toes, cm back from the point under the rings; further is harder. Null = not recorded.';
comment on column public.heavy_sets.ring_feet_cm is 'Ring rows: heels, cm back from the point under the rings; closer is harder. Null = not recorded.';

-- Backfill: every ring push-up so far was at 65 cm with the toes directly under the rings (0 cm)
update public.workouts
set pushup_feet = 0, updated_at = now()  -- so devices pick it up on their next sync
where pushup_variant = 'Rings' and pushup_height = 65 and pushup_feet is null;

-- Backfill: ring rows logged at 65 cm were with the heels 63 cm back. Older rows (no height recorded) stay unknown.
update public.heavy_sets
set ring_feet_cm = 63, updated_at = now()
where exercise = 'inverted-row' and ring_height_cm = 65 and ring_feet_cm is null;
