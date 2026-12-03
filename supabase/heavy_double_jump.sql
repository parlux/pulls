-- Heavy training: record the double-jump choice on an AMRAP set (Task 7).
-- Null = the program's default for that lift (on for press and bench, off for squat and deadlift).
alter table public.heavy_sets add column if not exists double_jump boolean;
comment on column public.heavy_sets.double_jump is 'AMRAP sets only: whether the 10+ rep double jump was taken. Null = program default.';
