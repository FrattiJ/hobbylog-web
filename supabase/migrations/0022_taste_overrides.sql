-- Corrections to the taste model from the Your Taste tab (Jacob, 2026-12-20):
-- genres marked 'not for me' (avoid) and genres the model wrongly thinks you
-- love or avoid (neutral). Read by What Next before it ranks anything.
alter table public.web_profile
  add column if not exists taste_overrides jsonb not null default '{}'::jsonb;
