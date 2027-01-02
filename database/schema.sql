-- Marlow social backend baseline.
-- Draft source schema only: do not apply to the shared Jarvis/Niko QA database.
-- Create a dedicated Marlow Supabase project before applying this file.

create extension if not exists pgcrypto;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (char_length(trim(display_name)) between 1 and 60),
  bio text not null default '' check (char_length(bio) <= 240),
  avatar_path text,
  website text,
  location text,
  visibility text not null default 'public' check (visibility in ('public','private')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  following_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 480),
  media_path text,
  visibility text not null default 'public' check (visibility in ('public','followers','private')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (char_length(trim(body)) > 0 or media_path is not null)
);

create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 240),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.saved_posts (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.reposts (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'direct' check (kind in ('direct','group')),
  title text check (title is null or char_length(title) <= 80),
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('follow','follow_request','like','comment')),
  post_id uuid references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create table if not exists public.blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  target_user_id uuid references auth.users(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  comment_id uuid references public.comments(id) on delete cascade,
  reason text not null check (reason in ('spam','harassment','hate','violence','sexual_content','impersonation','other')),
  details text not null default '' check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  created_at timestamptz not null default now(),
  check (num_nonnulls(target_user_id, post_id, comment_id) = 1)
);

create index if not exists posts_author_created_idx on public.posts(author_id, created_at desc);
create index if not exists posts_created_idx on public.posts(created_at desc);
create index if not exists follows_following_status_idx on public.follows(following_id, status, follower_id);
create index if not exists comments_post_created_idx on public.comments(post_id, created_at);
create index if not exists messages_conversation_created_idx on public.messages(conversation_id, created_at);
create index if not exists notifications_recipient_created_idx on public.notifications(recipient_id, created_at desc);
create index if not exists reports_status_created_idx on public.reports(status, created_at);
-- Cover the remaining foreign-key lookups identified by the live Performance Advisor.
-- Existing primary/composite indexes already cover the other foreign-key columns.
create index if not exists blocks_blocked_id_idx on public.blocks(blocked_id);
create index if not exists comments_author_id_idx on public.comments(author_id);
create index if not exists conversation_members_user_id_idx on public.conversation_members(user_id);
create index if not exists conversations_created_by_idx on public.conversations(created_by);
create index if not exists messages_sender_id_idx on public.messages(sender_id);
create index if not exists notifications_actor_id_idx on public.notifications(actor_id);
create index if not exists notifications_post_id_idx on public.notifications(post_id);
create index if not exists reports_comment_id_idx on public.reports(comment_id);
create index if not exists reports_post_id_idx on public.reports(post_id);
create index if not exists reports_reporter_id_idx on public.reports(reporter_id);
create index if not exists reports_target_user_id_idx on public.reports(target_user_id);
create index if not exists reposts_user_id_idx on public.reposts(user_id);
create index if not exists saved_posts_user_id_idx on public.saved_posts(user_id);
create index if not exists post_likes_user_id_idx on public.post_likes(user_id);

-- Private authorization helpers. They derive the caller from auth.uid(); callers cannot
-- impersonate another user by supplying a user ID for the viewer.
create or replace function private.marlow_can_view_profile(target_user uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  viewer uuid := auth.uid();
  target_visibility text;
begin
  if viewer is null then return false; end if;
  if viewer = target_user then return true; end if;

  if exists (
    select 1 from public.blocks b
    where (b.blocker_id = viewer and b.blocked_id = target_user)
       or (b.blocker_id = target_user and b.blocked_id = viewer)
  ) then return false; end if;

  select p.visibility into target_visibility
  from public.profiles p where p.user_id = target_user;

  if target_visibility is null then return false; end if;
  if target_visibility = 'public' then return true; end if;

  return exists (
    select 1 from public.follows f
    where f.follower_id = viewer
      and f.following_id = target_user
      and f.status = 'accepted'
  );
end;
$$;

create or replace function private.marlow_can_view_post(target_author uuid, post_visibility text)
returns boolean
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  viewer uuid := auth.uid();
begin
  if viewer is null then return false; end if;
  if viewer = target_author then return true; end if;
  if not private.marlow_can_view_profile(target_author) then return false; end if;
  if post_visibility = 'public' then return true; end if;
  if post_visibility = 'followers' then
    return exists (
      select 1 from public.follows f
      where f.follower_id = viewer
        and f.following_id = target_author
        and f.status = 'accepted'
    );
  end if;
  return false;
end;
$$;

revoke all on function private.marlow_can_view_profile(uuid) from public, anon;
revoke all on function private.marlow_can_view_post(uuid, text) from public, anon;
grant execute on function private.marlow_can_view_profile(uuid) to authenticated;
grant execute on function private.marlow_can_view_post(uuid, text) to authenticated;

create or replace function private.marlow_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  candidate text;
  display text;
begin
  display := coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
                      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
                      'New member');
  candidate := 'm_' || substr(replace(new.id::text, '-', ''), 1, 16);
  insert into public.profiles(user_id, handle, display_name)
  values (new.id, candidate, left(display, 60))
  on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke all on function private.marlow_handle_new_user() from public, anon, authenticated;
drop trigger if exists marlow_auth_user_created on auth.users;
create trigger marlow_auth_user_created
after insert on auth.users
for each row execute function private.marlow_handle_new_user();

create or replace function private.marlow_touch_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function private.marlow_touch_updated_at() from public, anon, authenticated;

drop trigger if exists marlow_profiles_touch on public.profiles;
create trigger marlow_profiles_touch before update on public.profiles
for each row execute function private.marlow_touch_updated_at();
drop trigger if exists marlow_follows_touch on public.follows;
create trigger marlow_follows_touch before update on public.follows
for each row execute function private.marlow_touch_updated_at();
drop trigger if exists marlow_posts_touch on public.posts;
create trigger marlow_posts_touch before update on public.posts
for each row execute function private.marlow_touch_updated_at();
drop trigger if exists marlow_comments_touch on public.comments;
create trigger marlow_comments_touch before update on public.comments
for each row execute function private.marlow_touch_updated_at();

create or replace function private.marlow_notify_social_event()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  recipient uuid;
  actor uuid;
  event_kind text;
  related_post uuid;
begin
  if tg_table_name = 'post_likes' then
    actor := new.user_id;
    select p.author_id into recipient from public.posts p where p.id = new.post_id;
    event_kind := 'like';
    related_post := new.post_id;
  elsif tg_table_name = 'comments' then
    actor := new.author_id;
    select p.author_id into recipient from public.posts p where p.id = new.post_id;
    event_kind := 'comment';
    related_post := new.post_id;
  elsif tg_table_name = 'follows' then
    actor := new.follower_id;
    recipient := new.following_id;
    event_kind := case when new.status = 'accepted' then 'follow' else 'follow_request' end;
  else
    return new;
  end if;

  if recipient is not null and actor is not null and recipient <> actor then
    insert into public.notifications(recipient_id, actor_id, kind, post_id)
    values (recipient, actor, event_kind, related_post);
  end if;
  return new;
end;
$$;
revoke all on function private.marlow_notify_social_event() from public, anon, authenticated;

drop trigger if exists marlow_like_notification on public.post_likes;
create trigger marlow_like_notification after insert on public.post_likes
for each row execute function private.marlow_notify_social_event();
drop trigger if exists marlow_comment_notification on public.comments;
create trigger marlow_comment_notification after insert on public.comments
for each row execute function private.marlow_notify_social_event();
drop trigger if exists marlow_follow_notification on public.follows;
create trigger marlow_follow_notification after insert on public.follows
for each row execute function private.marlow_notify_social_event();
drop trigger if exists marlow_follow_accepted_notification on public.follows;
create trigger marlow_follow_accepted_notification after update of status on public.follows
for each row when (old.status is distinct from new.status and new.status = 'accepted')
execute function private.marlow_notify_social_event();

alter table public.profiles enable row level security;
alter table public.follows enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.comments enable row level security;
alter table public.saved_posts enable row level security;
alter table public.reposts enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;

create policy "Marlow visible profiles" on public.profiles
for select to authenticated
using (private.marlow_can_view_profile(user_id));
create policy "Marlow owners update profiles" on public.profiles
for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Marlow participants read follows" on public.follows
for select to authenticated
using ((select auth.uid()) = follower_id or (select auth.uid()) = following_id);
create policy "Marlow users follow others" on public.follows
for insert to authenticated
with check (
  follower_id = (select auth.uid())
  and follower_id <> following_id
  and (
    status = 'pending'
    or exists (select 1 from public.profiles p where p.user_id = following_id and p.visibility = 'public')
  )
);
-- Follow relationship endpoints are immutable. Only the recipient may accept or
-- reject a pending request; a user cannot rewrite who follows whom or reopen a
-- completed relationship by updating the row directly.
create or replace function private.marlow_guard_follow_update()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, auth
as $
begin
  if new.follower_id is distinct from old.follower_id
     or new.following_id is distinct from old.following_id then
    raise exception 'Follow participants cannot be changed'
      using errcode = '42501';
  end if;

  if auth.uid() is null or auth.uid() <> old.following_id then
    raise exception 'Only the follow recipient can respond to a request'
      using errcode = '42501';
  end if;

  if old.status <> 'pending' or new.status not in ('accepted', 'rejected') then
    raise exception 'Only pending follow requests can be accepted or rejected'
      using errcode = '42501';
  end if;

  return new;
end;
$;
revoke all on function private.marlow_guard_follow_update() from public, anon, authenticated;

drop trigger if exists marlow_guard_follow_update on public.follows;
create trigger marlow_guard_follow_update
before update on public.follows
for each row execute function private.marlow_guard_follow_update();

create policy "Marlow target accepts follow requests" on public.follows
for update to authenticated
using (following_id = (select auth.uid()) and status = 'pending')
with check (
  following_id = (select auth.uid())
  and status in ('accepted', 'rejected')
);
create policy "Marlow participants unfollow" on public.follows
for delete to authenticated
using ((select auth.uid()) = follower_id or (select auth.uid()) = following_id);

create policy "Marlow readable posts" on public.posts
for select to authenticated
using (private.marlow_can_view_post(author_id, visibility));
create policy "Marlow authors create posts" on public.posts
for insert to authenticated
with check (author_id = (select auth.uid()));
create policy "Marlow authors edit posts" on public.posts
for update to authenticated
using (author_id = (select auth.uid()))
with check (author_id = (select auth.uid()));
create policy "Marlow authors delete posts" on public.posts
for delete to authenticated
using (author_id = (select auth.uid()));

create policy "Marlow readable likes" on public.post_likes
for select to authenticated
using (exists (select 1 from public.posts p where p.id = post_id and private.marlow_can_view_post(p.author_id, p.visibility)));
create policy "Marlow users like readable posts" on public.post_likes
for insert to authenticated
with check (user_id = (select auth.uid()) and exists (select 1 from public.posts p where p.id = post_id and private.marlow_can_view_post(p.author_id, p.visibility)));
create policy "Marlow users remove own likes" on public.post_likes
for delete to authenticated
using (user_id = (select auth.uid()));

create policy "Marlow readable comments" on public.comments
for select to authenticated
using (exists (select 1 from public.posts p where p.id = post_id and private.marlow_can_view_post(p.author_id, p.visibility)));
create policy "Marlow users comment on readable posts" on public.comments
for insert to authenticated
with check (author_id = (select auth.uid()) and exists (select 1 from public.posts p where p.id = post_id and private.marlow_can_view_post(p.author_id, p.visibility)));
create policy "Marlow authors delete own comments" on public.comments
for delete to authenticated
using (author_id = (select auth.uid()));

create policy "Marlow users read own saves" on public.saved_posts
for select to authenticated using (user_id = (select auth.uid()));
create policy "Marlow users save readable posts" on public.saved_posts
for insert to authenticated
with check (user_id = (select auth.uid()) and exists (select 1 from public.posts p where p.id = post_id and private.marlow_can_view_post(p.author_id, p.visibility)));
create policy "Marlow users unsave own posts" on public.saved_posts
for delete to authenticated using (user_id = (select auth.uid()));

create policy "Marlow readable reposts" on public.reposts
for select to authenticated
using (exists (select 1 from public.posts p where p.id = post_id and private.marlow_can_view_post(p.author_id, p.visibility)));
create policy "Marlow users repost readable posts" on public.reposts
for insert to authenticated
with check (user_id = (select auth.uid()) and exists (select 1 from public.posts p where p.id = post_id and private.marlow_can_view_post(p.author_id, p.visibility)));
create policy "Marlow users remove own reposts" on public.reposts
for delete to authenticated using (user_id = (select auth.uid()));

create policy "Marlow conversation participants read" on public.conversations
for select to authenticated
using (
  created_by = (select auth.uid())
  or exists (select 1 from public.conversation_members cm where cm.conversation_id = id and cm.user_id = (select auth.uid()))
);
create policy "Marlow users create conversations" on public.conversations
for insert to authenticated with check (created_by = (select auth.uid()));
create policy "Marlow creators update conversations" on public.conversations
for update to authenticated
using (created_by = (select auth.uid()))
with check (created_by = (select auth.uid()));
create policy "Marlow creators delete conversations" on public.conversations
for delete to authenticated using (created_by = (select auth.uid()));

create policy "Marlow members read membership" on public.conversation_members
for select to authenticated using (user_id = (select auth.uid()));
create policy "Marlow creators add members" on public.conversation_members
for insert to authenticated
with check (exists (
  select 1 from public.conversations c
  where c.id = conversation_id and c.created_by = (select auth.uid())
));
create policy "Marlow members leave or creators remove" on public.conversation_members
for delete to authenticated
using (
  user_id = (select auth.uid())
  or exists (select 1 from public.conversations c where c.id = conversation_id and c.created_by = (select auth.uid()))
);

create policy "Marlow members read messages" on public.messages
for select to authenticated
using (exists (
  select 1 from public.conversation_members cm
  where cm.conversation_id = messages.conversation_id and cm.user_id = (select auth.uid())
));
create policy "Marlow members send messages" on public.messages
for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and exists (select 1 from public.conversation_members cm where cm.conversation_id = messages.conversation_id and cm.user_id = (select auth.uid()))
);
create policy "Marlow senders delete own messages" on public.messages
for delete to authenticated using (sender_id = (select auth.uid()));

create policy "Marlow recipients read notifications" on public.notifications
for select to authenticated using (recipient_id = (select auth.uid()));
create policy "Marlow recipients mark notifications read" on public.notifications
for update to authenticated
using (recipient_id = (select auth.uid()))
with check (recipient_id = (select auth.uid()));

create policy "Marlow users read own blocks" on public.blocks
for select to authenticated using (blocker_id = (select auth.uid()));
create policy "Marlow users block accounts" on public.blocks
for insert to authenticated with check (blocker_id = (select auth.uid()) and blocker_id <> blocked_id);
create policy "Marlow users unblock accounts" on public.blocks
for delete to authenticated using (blocker_id = (select auth.uid()));

create policy "Marlow users submit reports" on public.reports
for insert to authenticated with check (reporter_id = (select auth.uid()));
create policy "Marlow users read own reports" on public.reports
for select to authenticated using (reporter_id = (select auth.uid()));

grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, delete on public.follows to authenticated;
grant update (status) on public.follows to authenticated;
grant select, insert, delete on public.posts, public.post_likes,
  public.comments, public.saved_posts, public.reposts, public.conversations,
  public.conversation_members, public.messages, public.blocks to authenticated;
grant update (body, media_path, visibility) on public.posts to authenticated;
grant update (title) on public.conversations to authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant select, insert on public.reports to authenticated;

-- No anon access and no service-role key in browser code. Media storage is deliberately
-- not provisioned here; use a private bucket and signed access after product visibility
-- rules are wired end-to-end.
