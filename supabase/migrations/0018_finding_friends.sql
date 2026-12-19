-- Finding friends without a directory of everyone (Jacob, 2026-12-19): an
-- invite link, a name search that needs three letters and answers with ten
-- names at most, and suggestions drawn from your friends' friends.

-- Every profile gets a code for its invite link.
alter table public.web_profile
  add column if not exists invite_code text unique
  default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);

update public.web_profile
set invite_code = substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)
where invite_code is null;

-- Opening someone's link makes you friends: sharing it was their yes, and
-- following it is yours. Returns who invited you, or nothing for a bad code.
create or replace function public.accept_invite(p_code text)
returns table(user_id uuid, username text)
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  me uuid := (select auth.uid());
  inviter uuid;
begin
  select p.user_id into inviter from web_profile p where p.invite_code = p_code;
  if inviter is null or me is null or inviter = me then return; end if;

  update friendships set status = 'accepted'
  where (requester = inviter and addressee = me) or (requester = me and addressee = inviter);
  if not found then
    insert into friendships (requester, addressee, status) values (inviter, me, 'accepted');
  end if;

  return query select p.user_id, p.username from web_profile p where p.user_id = inviter;
end;
$function$;

revoke all on function public.accept_invite(text) from public, anon;
grant execute on function public.accept_invite(text) to authenticated;

-- Search needs three letters and returns ten names at most, so it can find a
-- friend without listing the app.
create or replace function public.search_users(q text)
returns table(user_id uuid, username text, avatar_url text)
language sql
stable
security definer
set search_path to 'public'
as $function$
  select p.user_id, p.username, p.avatar_url
  from web_profile p
  where length(btrim(q)) >= 3
    and p.username ilike '%' || btrim(q) || '%'
    and p.user_id <> (select auth.uid())
  order by
    case
      when lower(p.username) = lower(btrim(q)) then 0
      when p.username ilike btrim(q) || '%'    then 1
      else 2
    end,
    length(p.username),
    p.username
  limit 10;
$function$;

-- People your friends are friends with, most mutual friends first, leaving
-- out anyone you already have a friendship or request with.
create or replace function public.friend_suggestions()
returns table(user_id uuid, username text, avatar_url text, mutual integer)
language sql
stable
security definer
set search_path to 'public'
as $function$
  with me as (select (select auth.uid()) as id),
  mine as (
    select case when f.requester = me.id then f.addressee else f.requester end as id
    from friendships f, me
    where f.status = 'accepted' and (f.requester = me.id or f.addressee = me.id)
  ),
  known as (
    select case when f.requester = me.id then f.addressee else f.requester end as id
    from friendships f, me
    where f.requester = me.id or f.addressee = me.id
  ),
  theirs as (
    select case when f.requester = mine.id then f.addressee else f.requester end as id
    from friendships f join mine on f.requester = mine.id or f.addressee = mine.id
    where f.status = 'accepted'
  )
  select p.user_id, p.username, p.avatar_url, count(*)::integer as mutual
  from theirs
  join web_profile p on p.user_id = theirs.id
  where theirs.id <> (select id from me)
    and theirs.id not in (select id from known)
    and coalesce(p.username, '') <> ''
  group by p.user_id, p.username, p.avatar_url
  order by mutual desc, p.username
  limit 10;
$function$;

revoke all on function public.friend_suggestions() from public, anon;
grant execute on function public.friend_suggestions() to authenticated;

-- The directory of everyone goes.
drop function if exists public.discover_users(integer);
