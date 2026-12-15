-- training_log: every set from all three programs in one long, read-only shape.
-- Spec: spec/SPEC-heavy-data.md. Run AFTER heavy.sql; safe to re-run.
-- Re-run (create or replace) whenever an easy-strength or calf exercise is added.
-- Ready for Claude to query (V2: read-only Supabase MCP connector).
-- Needs supabase/chinup_mix.sql (workouts.chinup_mix) and supabase/stepup_height.sql first. New columns only ever go at the end.

create or replace view public.training_log with (security_invoker = true) as

-- Heavy training (GreySkull LP): one row per set
select
  'heavy'::text as program,
  s.date,
  s.timestamp as logged_at,
  s.exercise,
  s.band as variant,
  null::text as side,
  s.kind,
  s.position as set_no,
  s.reps,
  s.seconds,
  s.weight_kg,
  coalesce(s.ring_height_cm, s.box_height_cm) as height_cm,  -- ring height (rows) or box height (box squats)
  case when s.kind in ('work', 'amrap') and s.weight_kg > 0 and s.reps >= 1
       then round(s.weight_kg * (1 + least(s.reps, 12) / 30.0), 1) end as e1rm_kg,  -- Epley, counting at most 12 reps
  s.note,
  s.ring_feet_cm as feet_cm,  -- ring rows: heels back from the point under the rings
  null::text as lead_band, null::int as lead_reps, null::text as tail_band, null::int as tail_reps
from public.heavy_sets s

union all

-- Easy strength (workouts): each row is one log of `sets` sets of `reps`, expanded to one row per set
select
  'easy', w.date, w.timestamp,
  e.exercise,
  nullif(concat_ws(' · ', e.variant, e.band), ''),
  null, 'work', n.set_no, e.reps, null, e.weight_kg, e.height_cm, null, coalesce(w.notes, ''),
  case when e.exercise = 'push-up' then w.pushup_feet end,
  -- Mixed chin-up sets: lead segment first, then tail (band null with reps set = unassisted)
  case when e.exercise = 'chin-up' then w.chinup_mix->0->>'band' end,
  case when e.exercise = 'chin-up' then (w.chinup_mix->0->>'reps')::int end,
  case when e.exercise = 'chin-up' then w.chinup_mix->1->>'band' end,
  case when e.exercise = 'chin-up' then (w.chinup_mix->1->>'reps')::int end
from public.workouts w
cross join lateral (values
  ('chin-up',     w.chinup_variant,     w.chinup_sets,     w.chinup_reps,     w.chinup_band, null::int,       null::numeric),
  ('push-up',     w.pushup_variant,     w.pushup_sets,     w.pushup_reps,     null,          w.pushup_height, null),
  ('deadbug',     w.deadbug_variant,    w.deadbug_sets,    w.deadbug_reps,    null,          null, null),
  ('burpee',      w.burpee_variant,     w.burpee_sets,     w.burpee_reps,     null,          null, null),
  ('split-squat', w.splitsquat_variant, w.splitsquat_sets, w.splitsquat_reps, null,          null, null),
  ('step-up',     w.stepup_variant,     w.stepup_sets,     w.stepup_reps,     null,          w.stepup_height, w.stepup_weight)
) as e(exercise, variant, sets, reps, band, height_cm, weight_kg)
cross join lateral generate_series(1, greatest(coalesce(e.sets, 1), 1)) as n(set_no)
where e.sets is not null or e.reps is not null

union all

-- Calf rehab: each per-exercise column is a jsonb array of sets ({reps}, {seconds}, {reps, weight}, {reps, height})
select
  'calf', c.date, c.timestamp,
  replace(regexp_replace(x.col, '_(left|right)$', ''), '_', '-'),
  null,
  case when x.col like '%\_left' then 'L' when x.col like '%\_right' then 'R' end,
  'work', t.ord::int,
  (t.v->>'reps')::numeric::int,
  (t.v->>'seconds')::numeric::int,
  (t.v->>'weight')::numeric,
  (t.v->>'height')::numeric::int,
  null,
  '',
  null::int,
  null, null, null, null
from public.calf_rehab c
cross join lateral (values
  ('pogo', to_jsonb(c.pogo)), ('weight_shift_hold', to_jsonb(c.weight_shift_hold)),
  ('elevated_raise_left', to_jsonb(c.elevated_raise_left)), ('seated_single_left', to_jsonb(c.seated_single_left)),
  ('weight_shift', to_jsonb(c.weight_shift)), ('sit_to_stand_left', to_jsonb(c.sit_to_stand_left)),
  ('sit_to_stand_right', to_jsonb(c.sit_to_stand_right)), ('toe_pushup_left', to_jsonb(c.toe_pushup_left)),
  ('heel_raise_left', to_jsonb(c.heel_raise_left)), ('heel_raise_right', to_jsonb(c.heel_raise_right)),
  ('big_toe_left', to_jsonb(c.big_toe_left)), ('big_toe_right', to_jsonb(c.big_toe_right)),
  ('seated_calf_raise', to_jsonb(c.seated_calf_raise)),
  ('iso_hold_left', to_jsonb(c.iso_hold_left)), ('iso_hold_right', to_jsonb(c.iso_hold_right)),
  ('bent_knee_left', to_jsonb(c.bent_knee_left)), ('bent_knee_right', to_jsonb(c.bent_knee_right))
) as x(col, sets)
cross join lateral jsonb_array_elements(case when jsonb_typeof(x.sets) = 'array' then x.sets else '[]'::jsonb end)
  with ordinality as t(v, ord);

comment on view public.training_log is 'Every set from all three programs (heavy = GreySkull LP, easy = daily easy strength, calf = calf rehab) in one shape, one row per set. Read-only.';
comment on column public.training_log.program is 'heavy, easy or calf.';
comment on column public.training_log.date is 'Local training date (Australia/Melbourne).';
comment on column public.training_log.logged_at is 'When the set (heavy) or log entry (easy, calf) was recorded.';
comment on column public.training_log.exercise is 'Exercise id. Heavy: see heavy_sets.exercise. Calf: column name without side suffix.';
comment on column public.training_log.variant is 'Heavy: chin-up band. Easy: variant (e.g. Band-Assisted, Rings) and band.';
comment on column public.training_log.side is 'L or R for single-leg calf work; otherwise null.';
comment on column public.training_log.kind is 'warmup, work or amrap (heavy only distinguishes these; easy and calf are all work).';
comment on column public.training_log.set_no is 'Set number within the log entry (heavy: position within the session).';
comment on column public.training_log.weight_kg is 'Load in kg (heavy: total incl. the 8 kg bar; calf: kettlebell; easy: weight held on step-ups).';
comment on column public.training_log.height_cm is 'Ring height (ring push-ups, ring rows), hand height (incline push-ups), step height (step-ups) or seat height (calf sit to stand), cm.';
comment on column public.training_log.e1rm_kg is 'Estimated 1-rep max (Epley: weight × (1 + reps/30), counting at most 12 reps, so longer sets are scored conservatively) for heavy work/amrap sets with a weight.';
comment on column public.training_log.lead_band is 'Mixed chin-up sets: band of the lead (first, lighter) segment; null with lead_reps set = unassisted. Null for every other set.';
comment on column public.training_log.lead_reps is 'Mixed chin-up sets: reps on the lead band, done first.';
comment on column public.training_log.tail_band is 'Mixed chin-up sets: band the set finished on (also in variant).';
comment on column public.training_log.tail_reps is 'Mixed chin-up sets: reps on the tail band; reps = lead_reps + tail_reps.';
comment on column public.training_log.feet_cm is 'Ring rows (heels) and ring push-ups (toes): cm back along the floor from the point directly under the rings. Rows: closer is harder. Push-ups: further is harder.';
