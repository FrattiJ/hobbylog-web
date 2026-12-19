-- Notes close to everyone but their owner. Friends read entries only through
-- friend_entries() and friends_feed() (0016), which leave notes out; this takes
-- away the direct row access that let a friend's account select them.
--
-- Applied after the app that reads through those functions was live, so no
-- friend view broke in between.

alter policy web_entries_select on public.web_entries
  using (user_id = (select auth.uid()));
