-- A one-time safety copy from the November progress fix, long done. It had
-- row-level security off, so anyone with the public key could read or change
-- it. Removed at Jacob's call, 2026-12-19.
drop table if exists public.web_entries_progress_backup_20261110;
