-- Marlow authenticated social runtime
-- Apply to the dedicated Marlow Supabase project only.
-- All access is scoped to auth.uid(); no service-role key is used by the browser.

-- A participant may see the other member rows in their own direct conversation.
create or replace function private.marlow_is_conversation_member(target_conversation uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
  select auth.uid() is not null and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = target_conversation
      and cm.user_id = auth.uid()
  );
$$;
revoke all on function private.marlow_is_conversation_member(uuid) from public, anon;
grant execute on function private.marlow_is_conversation_member(uuid) to authenticated;

drop policy if exists "Marlow members read membership" on public.conversation_members;
create policy "Marlow participants read conversation membership"
on public.conversation_members
for select to authenticated
using (private.marlow_is_conversation_member(conversation_id));

grant update (last_read_at) on public.conversation_members to authenticated;

drop policy if exists "Marlow members update own read cursor" on public.conversation_members;
create policy "Marlow members update own read cursor"
on public.conversation_members
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));


-- Tighten follow state transitions and make both relationship endpoints immutable.
create or replace function private.marlow_guard_follow_update()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, auth
as $$
begin
  if new.follower_id is distinct from old.follower_id
     or new.following_id is distinct from old.following_id then
    raise exception 'Follow participants cannot be changed' using errcode = '42501';
  end if;
  if auth.uid() is null or auth.uid() <> old.following_id then
    raise exception 'Only the follow recipient can respond to a request' using errcode = '42501';
  end if;
  if old.status <> 'pending' or new.status not in ('accepted', 'rejected') then
    raise exception 'Only pending follow requests can be accepted or rejected' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.marlow_guard_follow_update() from public, anon, authenticated;
drop trigger if exists marlow_guard_follow_update on public.follows;
create trigger marlow_guard_follow_update
before update on public.follows
for each row execute function private.marlow_guard_follow_update();

drop policy if exists "Marlow target accepts follow requests" on public.follows;
create policy "Marlow target accepts follow requests" on public.follows
for update to authenticated
using (following_id = (select auth.uid()) and status = 'pending')
with check (following_id = (select auth.uid()) and status in ('accepted', 'rejected'));

-- Message alerts are emitted by the database, never trusted to the browser.
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
check (kind in ('follow', 'follow_request', 'like', 'comment', 'message'));

create or replace function private.marlow_notify_message()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  insert into public.notifications(recipient_id, actor_id, kind, post_id)
  select cm.user_id, new.sender_id, 'message', null
  from public.conversation_members cm
  where cm.conversation_id = new.conversation_id
    and cm.user_id <> new.sender_id;
  return new;
end;
$$;
revoke all on function private.marlow_notify_message() from public, anon, authenticated;
drop trigger if exists marlow_message_notification on public.messages;
create trigger marlow_message_notification
after insert on public.messages
for each row execute function private.marlow_notify_message();

-- Private media storage: users upload into their own UUID folder. Other users can
-- receive signed URLs only when the corresponding post is visible under post RLS.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marlow-media', 'marlow-media', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Marlow users upload own media" on storage.objects;
create policy "Marlow users upload own media" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'marlow-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
drop policy if exists "Marlow users read visible media" on storage.objects;
create policy "Marlow users read visible media" on storage.objects
for select to authenticated
using (
  bucket_id = 'marlow-media'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (
      select 1 from public.posts p
      where p.media_path = storage.objects.name
        and private.marlow_can_view_post(p.author_id, p.visibility)
    )
  )
);
drop policy if exists "Marlow users delete own media" on storage.objects;
create policy "Marlow users delete own media" on storage.objects
for delete to authenticated
using (
  bucket_id = 'marlow-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

-- Enable realtime delivery for inbox and alert updates where the standard publication exists.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='messages') then
      alter publication supabase_realtime add table public.messages;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='notifications') then
      alter publication supabase_realtime add table public.notifications;
    end if;
  end if;
end;
$$;
