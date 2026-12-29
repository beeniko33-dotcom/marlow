-- Two-account RLS smoke test for the Marlow runtime migration.
-- Execute against a disposable Supabase project or inside a rollback-only transaction.
-- Test identities are synthetic; all inserted rows are rolled back.

begin;
insert into auth.users (id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
values
 ('a1b2c3d4-1111-4000-8000-000000000001','authenticated','authenticated','marlow-rls-a@example.test','',now(),'{}'::jsonb,'{"display_name":"RLS Test A"}'::jsonb),
 ('b2c3d4e5-2222-4000-8000-000000000002','authenticated','authenticated','marlow-rls-b@example.test','',now(),'{}'::jsonb,'{"display_name":"RLS Test B"}'::jsonb)
on conflict (id) do nothing;

set local role authenticated;
do $$
declare
 a uuid := 'a1b2c3d4-1111-4000-8000-000000000001';
 b uuid := 'b2c3d4e5-2222-4000-8000-000000000002';
 public_post uuid; private_post uuid; convo uuid;
 row_count integer; affected integer;
begin
 perform set_config('request.jwt.claim.sub',a::text,true);
 insert into public.posts(author_id,body,visibility) values(a,'RLS public test','public') returning id into public_post;
 insert into public.posts(author_id,body,visibility) values(a,'RLS private test','followers') returning id into private_post;
 update public.profiles set bio='Updated by test account A' where user_id=a;
 get diagnostics affected=row_count;
 if affected<>1 then raise exception 'FAIL: profile owner cannot update own profile'; end if;
 insert into public.conversations(created_by,kind) values(a,'direct') returning id into convo;
 insert into public.conversation_members(conversation_id,user_id) values(convo,a),(convo,b);
 insert into public.messages(conversation_id,sender_id,body) values(convo,a,'hello from account A');
 insert into public.follows(follower_id,following_id,status) values(a,b,'pending');

 perform set_config('request.jwt.claim.sub',b::text,true);
 select count(*) into row_count from public.profiles where user_id=a;
 if row_count<>1 then raise exception 'FAIL: public profile not visible to second account'; end if;
 select count(*) into row_count from public.conversation_members where conversation_id=convo;
 if row_count<>2 then raise exception 'FAIL: conversation participant visibility'; end if;
 select count(*) into row_count from public.messages where conversation_id=convo;
 if row_count<>1 then raise exception 'FAIL: message recipient visibility'; end if;
 select count(*) into row_count from public.posts where id=private_post;
 if row_count<>0 then raise exception 'FAIL: private post isolation'; end if;
 select count(*) into row_count from public.posts where id=public_post;
 if row_count<>1 then raise exception 'FAIL: public post visibility'; end if;
 update public.profiles set bio='Unauthorized profile edit' where user_id=a;
 get diagnostics affected=row_count;
 if affected<>0 then raise exception 'FAIL: second account edited another profile'; end if;
 select count(*) into row_count from public.notifications where kind='message' and actor_id=a;
 if row_count<>1 then raise exception 'FAIL: message notification delivery'; end if;

 begin
   update public.follows set follower_id=b where follower_id=a and following_id=b;
   raise exception 'FAIL: follow endpoints must be immutable';
 exception when sqlstate '42501' then null;
 end;

 update public.follows set status='accepted' where follower_id=a and following_id=b;
 insert into public.follows(follower_id,following_id,status) values(b,a,'pending');
 insert into public.post_likes(post_id,user_id) values(public_post,b);
 insert into public.comments(post_id,author_id,body) values(public_post,b,'RLS comment test');
 insert into public.reposts(post_id,user_id) values(public_post,b);
 insert into public.saved_posts(post_id,user_id) values(public_post,b);
 delete from public.posts where id=public_post;
 get diagnostics affected=row_count;
 if affected<>0 then raise exception 'FAIL: cannot delete another member post'; end if;
 update public.conversation_members set last_read_at=now() where conversation_id=convo and user_id=b;
 if not found then raise exception 'FAIL: member read cursor update'; end if;

 perform set_config('request.jwt.claim.sub',a::text,true);
 update public.follows set status='rejected' where follower_id=b and following_id=a;
 select count(*) into row_count from public.follows where follower_id=b and following_id=a and status='rejected';
 if row_count<>1 then raise exception 'FAIL: recipient cannot reject pending follow request'; end if;
 select count(*) into row_count from public.notifications where kind='like' and actor_id=b;
 if row_count<>1 then raise exception 'FAIL: like notification delivery'; end if;
 select count(*) into row_count from public.comments where post_id=public_post and author_id=b;
 if row_count<>1 then raise exception 'FAIL: author cannot read comment from second account'; end if;
 select count(*) into row_count from public.post_likes where post_id=public_post and user_id=b;
 if row_count<>1 then raise exception 'FAIL: author cannot read like from second account'; end if;
 select count(*) into row_count from public.reposts where post_id=public_post and user_id=b;
 if row_count<>1 then raise exception 'FAIL: author cannot read repost from second account'; end if;
 raise notice 'PASS: two-account RLS smoke test passed.';
end $$;
rollback;
