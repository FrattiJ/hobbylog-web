-- Notes are the owner's notepad and no one else may read them; reviews are
-- meant to be read. Friends stop reading web_entries rows directly (0017 closes
-- that) and read a friend's library and the activity feed through these two
-- functions instead. Each returns whole entry rows with the notes column
-- emptied; the review rides along in metadata.review.
--
-- Same rules as the old row policy: accepted friends only, and nothing an owner
-- marked private.

create or replace function public.friend_entries(p_friend uuid)
returns setof public.web_entries
language sql
stable
security definer
set search_path to 'public'
as $function$
  select r.*
  from web_entries e
  cross join lateral jsonb_populate_record(null::public.web_entries, to_jsonb(e) - 'notes') r
  where e.user_id = p_friend
    and are_friends((select auth.uid()), p_friend)
    and coalesce(e.is_private, false) = false
  order by e.updated_at desc;
$function$;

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
  order by e.updated_at desc
  limit least(greatest(coalesce(p_limit, 40), 1), 200);
$function$;

revoke all on function public.friend_entries(uuid) from public, anon;
grant execute on function public.friend_entries(uuid) to authenticated;
revoke all on function public.friends_feed(integer) from public, anon;
grant execute on function public.friends_feed(integer) to authenticated;

-- Before 0.13.0 friends read a finished entry's notes as its review. Those
-- notes become the entry's review here, so friends keep seeing them once notes
-- close. Recipes have no review, and private entries were never shown. The
-- notes themselves stay as they are.
update public.web_entries
set metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('review', btrim(notes))
where status = 'completed'
  and hobby_category <> 'cooking'
  and coalesce(is_private, false) = false
  and nullif(btrim(notes), '') is not null
  and nullif(btrim(coalesce(metadata->>'review', '')), '') is null;
