-- Heavy training (GreySkull LP): one row per workout and one row per set.
-- Spec: spec/SPEC-heavy-data.md. Run in the Supabase SQL editor; safe to re-run.
-- Run BEFORE using an app version that syncs heavy training, or its sets stay on the device and keep retrying.

create table if not exists public.heavy_sessions (
  id uuid primary key,
  date date not null,
  started_at timestamptz,
  finished_at timestamptz,
  day text,
  program text,
  note text not null default '',
  source text not null default 'app' check (source in ('app', 'hevy')),
  timestamp timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.heavy_sets (
  id uuid primary key,
  session_id uuid not null,   -- no foreign key: offline pushes can arrive out of order
  date date not null,
  exercise text not null,
  lift text not null,
  position int not null,
  kind text not null check (kind in ('warmup', 'work', 'amrap')),
  weight_kg numeric(6,2),
  reps int,
  seconds int,
  band text,
  ring_height_cm int,
  double_jump boolean,
  box_height_cm int,
  target_weight_kg numeric(6,2),
  target_reps int,
  note text not null default '',
  timestamp timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists heavy_sessions_date on public.heavy_sessions (date);
create index if not exists heavy_sets_session on public.heavy_sets (session_id);
create index if not exists heavy_sets_date on public.heavy_sets (date);
create index if not exists heavy_sets_exercise_date on public.heavy_sets (exercise, date);
create index if not exists heavy_sessions_updated on public.heavy_sessions (updated_at);
create index if not exists heavy_sets_updated on public.heavy_sets (updated_at);

alter table public.heavy_sessions enable row level security;
alter table public.heavy_sets enable row level security;

drop policy if exists "Signed-in users can read and write heavy_sessions" on public.heavy_sessions;
create policy "Signed-in users can read and write heavy_sessions"
  on public.heavy_sessions for all to authenticated using (true) with check (true);
drop policy if exists "Signed-in users can read and write heavy_sets" on public.heavy_sets;
create policy "Signed-in users can read and write heavy_sets"
  on public.heavy_sets for all to authenticated using (true) with check (true);

-- Incremental sync fetches rows whose updated_at moved since the last sync
create or replace function public.heavy_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create or replace trigger heavy_sessions_touch_updated_at
  before update on public.heavy_sessions
  for each row execute function public.heavy_touch_updated_at();
create or replace trigger heavy_sets_touch_updated_at
  before update on public.heavy_sets
  for each row execute function public.heavy_touch_updated_at();

-- Plain-English descriptions, so Claude (or anyone) can read the data without the app
comment on table public.heavy_sessions is 'One heavy-training (GreySkull LP) workout. Sets are in heavy_sets.';
comment on column public.heavy_sessions.date is 'Local training date (Australia/Melbourne).';
comment on column public.heavy_sessions.started_at is 'When the workout started.';
comment on column public.heavy_sessions.finished_at is 'When it finished; null while in progress. Auto-finished at the last set after 1 hour idle.';
comment on column public.heavy_sessions.day is 'Program day label from the app; null for sessions imported from Hevy.';
comment on column public.heavy_sessions.program is 'Program version that generated the targets, e.g. gslp-v1; hevy for imported sessions.';
comment on column public.heavy_sessions.note is 'Free-text note. For Hevy imports: the Hevy workout title (Day A/C = squat day, Day B = deadlift day).';
comment on column public.heavy_sessions.source is 'app = logged in Pulls; hevy = imported from the Hevy app.';

comment on table public.heavy_sets is 'One set of heavy training. Join to heavy_sessions on session_id. See also the training_log view.';
comment on column public.heavy_sets.session_id is 'The heavy_sessions row this set belongs to.';
comment on column public.heavy_sets.date is 'Local training date, copied from the session.';
comment on column public.heavy_sets.exercise is 'Specific movement, stable id: box-squat, back-squat, goblet-squat, squat-assisted-full-depth, back-squat-overcoming, deadlift, bench, seated-press, standing-press, chin-up, inverted-row. Variants are separate exercises.';
comment on column public.heavy_sets.lift is 'Movement family for grouping: squat, deadlift, bench, press, chin, row.';
comment on column public.heavy_sets.position is 'Order of the set within the session.';
comment on column public.heavy_sets.kind is 'warmup, work (working set), or amrap (last set taken to failure; GreySkull 5+ set).';
comment on column public.heavy_sets.weight_kg is 'Total load in kg including the 8 kg bar. Null for band-assisted and bodyweight sets.';
comment on column public.heavy_sets.reps is 'Reps completed.';
comment on column public.heavy_sets.seconds is 'Duration in seconds for timed sets, e.g. one overcoming (isometric) back-squat push.';
comment on column public.heavy_sets.band is 'Assistance band for chin-ups: Purple + Orange, Purple + Red, Purple, Orange or Red (heaviest assist first). Null = no band or not recorded.';
comment on column public.heavy_sets.box_height_cm is 'Box squats only: box height in cm; lower is harder. Null = not recorded.';
comment on column public.heavy_sets.double_jump is 'AMRAP sets only: whether the 10+ rep double jump was taken. Null = program default.';
comment on column public.heavy_sets.ring_height_cm is 'Ring height in cm for ring inverted rows; lower is harder. Null = not recorded.';
comment on column public.heavy_sets.target_weight_kg is 'Weight the program prescribed; differs from weight_kg when overridden. Null for Hevy imports.';
comment on column public.heavy_sets.target_reps is 'Reps the program prescribed (minimum for amrap). Null for Hevy imports.';
comment on column public.heavy_sets.note is 'Free-text note. For Hevy imports: that exercise''s Hevy notes, or the raw Hevy assist value for chin-ups.';
