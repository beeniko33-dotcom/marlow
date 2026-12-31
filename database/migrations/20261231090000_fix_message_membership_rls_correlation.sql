begin;

-- Qualify the outer messages row explicitly. Without this qualification,
-- PostgreSQL can bind "conversation_id" to the inner conversation_members
-- relation, making the predicate cm.conversation_id = cm.conversation_id.
drop policy if exists "Marlow members read messages" on public.messages;
create policy "Marlow members read messages" on public.messages
for select to authenticated
using (
  exists (
    select 1
    from public.conversation_members cm
    where cm.conversation_id = messages.conversation_id
      and cm.user_id = (select auth.uid())
  )
);

drop policy if exists "Marlow members send messages" on public.messages;
create policy "Marlow members send messages" on public.messages
for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and exists (
    select 1
    from public.conversation_members cm
    where cm.conversation_id = messages.conversation_id
      and cm.user_id = (select auth.uid())
  )
);

commit;
