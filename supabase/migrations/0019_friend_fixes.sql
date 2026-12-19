-- Fixes from the review of 0018.
--
-- Name search treated % and _ as wildcards, so "___" matched everyone and the
-- directory 0018 removed could be paged through again. Both are now literal.
create or replace function public.search_users(q text)
returns table(user_id uuid, username text, avatar_url text)
language sql
stable
security definer
set search_path to 'public'
as $function$
  with term as (
    select btrim(q) as raw,
           replace(replace(replace(btrim(q), '\', '\\'), '%', '\%'), '_', '\_') as safe
  )
  select p.user_id, p.username, p.avatar_url
  from web_profile p, term
  where length(term.raw) >= 3
    and p.username ilike '%' || term.safe || '%' escape '\'
    and p.user_id <> (select auth.uid())
  order by
    case
      when lower(p.username) = lower(term.raw) then 0
      when p.username ilike term.safe || '%' escape '\' then 1
      else 2
    end,
    length(p.username),
    p.username
  limit 10;
$function$;

-- The feed is news: finished, started, dropped. Filtering here, before the
-- limit, keeps a friend's big backlog import from pushing every finish out,
-- and ordering by when it happened keeps a progress log on an old book from
-- reading as "started just now".
create or replace function public.friends_feed(p_limit integer default 40)
returns setof public.web_entries
language sql
stable
security definer
set search_path to 'public'
as $function$
  with friends as (
    select case when f.requester = (select auth.uid()) then f.addressee else f.requester end as id
    from friendships f
    where f.status = 'accepted'
      and (f.requester = (select auth.uid()) or f.addressee = (select auth.uid()))
  )
  select r.*
  from web_entries e
  join friends on friends.id = e.user_id
  cross join lateral jsonb_populate_record(null::public.web_entries, to_jsonb(e) - 'notes') r
  where coalesce(e.is_private, false) = false
    and e.status in ('completed', 'in_progress', 'dropped')
  order by coalesce(
    case e.status when 'completed' then e.date_completed::timestamptz + interval '12 hours'
                  when 'in_progress' then e.date_started::timestamptz + interval '12 hours' end,
    e.updated_at) desc
  limit least(greatest(coalesce(p_limit, 40), 1), 200);
$function$;
