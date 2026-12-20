-- Commits to a linked GitHub repository become sessions (Jacob, 2026-12-20).
--
-- A project entry is linked to a repository ('owner/name'). The repository's
-- own webhook posts each push to /api/github/webhook/<hook_id>, signed with the
-- owner's secret. Every commit is kept once, and each day's commits on an entry
-- fold into one session: the commit subjects are its note, and its time is
-- estimated from the gaps between commits.
--
-- The app treats all of this as optional: until it is applied, Edit Details
-- cannot save a repository and an entry page shows no GitHub card.

-- One webhook address and signing secret per person, shared by all their repos.
create table if not exists public.web_github_hooks (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  hook_id    uuid not null unique default gen_random_uuid(),
  secret     text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  -- A commit lands on the day it was made where its owner lives, not in UTC.
  timezone   text not null default 'UTC',
  created_at timestamptz not null default now()
);

-- Which repository an entry follows. Its own table, not entry metadata: friends
-- can read an entry's metadata, and the name of a private repository is not
-- theirs to see.
create table if not exists public.web_github_links (
  entry_id   uuid primary key references public.web_entries(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  repo       text not null check (repo ~ '^[a-z0-9_.-]+/[a-z0-9_.-]+$'),
  created_at timestamptz not null default now()
);

create index if not exists web_github_links_repo_idx on public.web_github_links (user_id, repo);

-- Every commit received, once per entry. Only the webhook writes here.
create table if not exists public.web_github_commits (
  entry_id     uuid not null references public.web_entries(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  repo         text not null,
  sha          text not null,
  message      text not null,
  committed_at timestamptz not null,
  day          date not null,
  primary key (entry_id, sha)
);

create index if not exists web_github_commits_day_idx on public.web_github_commits (entry_id, day);

alter table public.web_github_hooks   enable row level security;
alter table public.web_github_links   enable row level security;
alter table public.web_github_commits enable row level security;

-- Your own rows only, on all three. auth.uid() sits in a scalar sub-select so
-- it is evaluated once per statement.
drop policy if exists web_github_hooks_select on public.web_github_hooks;
create policy web_github_hooks_select on public.web_github_hooks
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists web_github_hooks_insert on public.web_github_hooks;
create policy web_github_hooks_insert on public.web_github_hooks
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists web_github_hooks_update on public.web_github_hooks;
create policy web_github_hooks_update on public.web_github_hooks
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- A link can only point one of your own entries at a repository.
drop policy if exists web_github_links_select on public.web_github_links;
create policy web_github_links_select on public.web_github_links
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists web_github_links_insert on public.web_github_links;
create policy web_github_links_insert on public.web_github_links
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.web_entries e where e.id = entry_id and e.user_id = (select auth.uid()))
  );

drop policy if exists web_github_links_update on public.web_github_links;
create policy web_github_links_update on public.web_github_links
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists web_github_links_delete on public.web_github_links;
create policy web_github_links_delete on public.web_github_links
  for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists web_github_commits_select on public.web_github_commits;
create policy web_github_commits_select on public.web_github_commits
  for select to authenticated using (user_id = (select auth.uid()));

-- Where a session came from when it was not typed in: 'github'.
alter table public.web_sessions add column if not exists source text;

-- One commit session per entry per day.
create unique index if not exists web_sessions_github_day_idx
  on public.web_sessions (entry_id, date) where source = 'github';

-- One push, written whole or not at all. For each of the person's entries that
-- follows the repository: keep the commits not seen before, rebuild the session
-- of each day that gained one, and start the entry if it was waiting. Returns
-- how many commits were new.
--
-- Only days that gained a commit are rebuilt, so a session deleted by hand
-- stays deleted when its commits arrive again on another branch.
--
-- A day's time is a guess: 30 minutes for its first commit, then the gap before
-- each later one, up to two hours, so a lunch break does not count as work.
create or replace function public.web_github_log_push(p_user uuid, p_repo text, p_commits jsonb)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_zone   text;
  v_link   record;
  v_days   date[];
  v_new    integer;
  v_logged integer := 0;
begin
  select h.timezone into v_zone from public.web_github_hooks h where h.user_id = p_user;
  if v_zone is null or not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = v_zone) then
    v_zone := 'UTC';
  end if;

  for v_link in
    select l.entry_id, e.status, e.hobby_category
    from public.web_github_links l
    join public.web_entries e on e.id = l.entry_id
    where l.user_id = p_user and l.repo = p_repo
  loop
    with fresh as (
      insert into public.web_github_commits (entry_id, user_id, repo, sha, message, committed_at, day)
      select v_link.entry_id, p_user, p_repo, c->>'id', c->>'message',
             (c->>'timestamp')::timestamptz, ((c->>'timestamp')::timestamptz at time zone v_zone)::date
      from jsonb_array_elements(p_commits) c
      on conflict (entry_id, sha) do nothing
      returning day
    )
    select array_agg(distinct day), count(*) into v_days, v_new from fresh;
    continue when v_new = 0;
    v_logged := v_logged + v_new;

    insert into public.web_sessions (user_id, entry_id, date, duration_minutes, notes, source)
    select p_user, v_link.entry_id, t.day, t.minutes, n.notes, 'github'
    from (
      select g.day, round(30 + coalesce(sum(least(g.gap, 120)) filter (where g.gap is not null), 0))::integer as minutes
      from (
        select c.day,
               extract(epoch from c.committed_at - lag(c.committed_at) over (partition by c.day order by c.committed_at)) / 60 as gap
        from public.web_github_commits c
        where c.entry_id = v_link.entry_id and c.day = any (v_days)
      ) g
      group by g.day
    ) t
    left join (
      select s.day, string_agg(s.subject, E'\n' order by s.first_at) as notes
      from (
        select c.day, btrim(split_part(c.message, E'\n', 1)) as subject, min(c.committed_at) as first_at
        from public.web_github_commits c
        where c.entry_id = v_link.entry_id and c.day = any (v_days)
        group by 1, 2
      ) s
      where s.subject <> ''
      group by s.day
    ) n using (day)
    on conflict (entry_id, date) where source = 'github'
      do update set duration_minutes = excluded.duration_minutes, notes = excluded.notes;

    -- Work on something waiting starts it, the same as logging by hand.
    if v_link.status in ('backlog', 'wishlist') then
      update public.web_entries e
        set status = 'in_progress',
            date_started = coalesce(e.date_started, (select min(d) from unnest(v_days) d)),
            updated_at = now()
        where e.id = v_link.entry_id;
    else
      update public.web_entries e set updated_at = now() where e.id = v_link.entry_id;
    end if;

    -- Leaving the backlog opens a gap in its ranking, so close it.
    if v_link.status = 'backlog' then
      update public.web_entries e
        set priority = r.rank
        from (
          select b.id, row_number() over (order by b.priority asc nulls last) as rank
          from public.web_entries b
          where b.user_id = p_user and b.hobby_category = v_link.hobby_category and b.status = 'backlog'
        ) r
        where e.id = r.id and e.priority is distinct from r.rank;
    end if;
  end loop;

  return v_logged;
end;
$$;

revoke all on function public.web_github_log_push(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.web_github_log_push(uuid, text, jsonb) to service_role;
