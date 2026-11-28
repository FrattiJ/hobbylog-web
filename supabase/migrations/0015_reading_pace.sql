-- Reading pace: how long one page takes you, in seconds.
--
-- Every book estimate in the app (backlog hours, length bands, the plan, the
-- suggestion engine) turns a page count into hours at one fixed rate, 1.5
-- minutes a page. That is a fair average and wrong for nearly everyone. Timing
-- yourself on a single page is the cheapest honest measurement there is, so the
-- setting takes exactly that number rather than asking for words per minute,
-- which nobody knows and page sizes make meaningless anyway.
--
-- Null means "not set": the app keeps the 1.5 minute default. The bounds are
-- 10 seconds (skimming a picture book) to 20 minutes (dense technical text).
alter table public.web_profile
  add column if not exists reading_sec_per_page smallint
    check (reading_sec_per_page is null or reading_sec_per_page between 10 and 1200);
