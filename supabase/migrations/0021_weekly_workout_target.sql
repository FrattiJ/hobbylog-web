-- The Fitness streak counts weeks in which you hit a workouts-per-week target
-- rather than days in a row, so rest days never break it (Jacob, 2026-12-19).
alter table public.web_profile
  add column if not exists workouts_per_week smallint not null default 3
  check (workouts_per_week between 1 and 7);
