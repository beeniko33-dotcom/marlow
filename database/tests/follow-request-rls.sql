-- Marlow follow-request RLS regression tests.
-- Run only against a disposable local Supabase test database with pgTAP enabled.
-- Fixtures are created inside this test transaction and rolled back by the test runner.

begin;

select plan(8);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data
) values
  ('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'marlow-follow-a@example.test', '', now(), '{}'::jsonb, '{"display_name":"Follow A"}'::jsonb),
  ('10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'marlow-follow-b@example.test', '', now(), '{}'::jsonb, '{"display_name":"Follow B"}'::jsonb),
  ('10000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'marlow-follow-c@example.test', '', now(), '{}'::jsonb, '{"display_name":"Follow C"}'::jsonb)
on conflict (id) do nothing;

insert into public.follows (follower_id, following_id, status) values
  ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'pending'),
  ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'pending');

set local role authenticated;

-- Recipient B can accept A's pending request.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select results_eq(
  $$update public.follows set status = 'accepted'
    where follower_id = '10000000-0000-4000-8000-000000000001'
      and following_id = '10000000-0000-4000-8000-000000000002'
    returning status$$,
  $$select 'accepted'::text$$,
  'recipient can accept a pending request'
);

-- Sender A cannot update the recipient-owned request.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select is_empty(
  $$update public.follows set status = 'rejected'
    where follower_id = '10000000-0000-4000-8000-000000000001'
      and following_id = '10000000-0000-4000-8000-000000000002'
    returning status$$,
  'sender cannot update a follow request'
);

-- Recipient B cannot rewrite either participant identifier.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select throws_ok(
  $$update public.follows set follower_id = '10000000-0000-4000-8000-000000000003'
    where follower_id = '10000000-0000-4000-8000-000000000001'
      and following_id = '10000000-0000-4000-8000-000000000002'$$,
  '42501',
  'Follow participants cannot be changed',
  'recipient cannot replace the follower'
);
select throws_ok(
  $$update public.follows set following_id = '10000000-0000-4000-8000-000000000003'
    where follower_id = '10000000-0000-4000-8000-000000000001'
      and following_id = '10000000-0000-4000-8000-000000000002'$$,
  '42501',
  'Follow participants cannot be changed',
  'recipient cannot replace the followed account'
);

-- Completed requests cannot be reopened.
select throws_ok(
  $$update public.follows set status = 'pending'
    where follower_id = '10000000-0000-4000-8000-000000000001'
      and following_id = '10000000-0000-4000-8000-000000000002'$$,
  '42501',
  'Only pending follow requests can be accepted or rejected',
  'accepted request cannot be reopened'
);

-- Unrelated user C cannot update A's request to B.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
select is_empty(
  $$update public.follows set status = 'accepted'
    where follower_id = '10000000-0000-4000-8000-000000000001'
      and following_id = '10000000-0000-4000-8000-000000000002'
    returning status$$,
  'unrelated user cannot update another relationship'
);

-- Recipient C can reject A's still-pending request.
select results_eq(
  $$update public.follows set status = 'rejected'
    where follower_id = '10000000-0000-4000-8000-000000000001'
      and following_id = '10000000-0000-4000-8000-000000000003'
    returning status$$,
  $$select 'rejected'::text$$,
  'recipient can reject a pending request'
);

-- Sender A may still remove their own relationship.
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select results_eq(
  $$delete from public.follows
    where follower_id = '10000000-0000-4000-8000-000000000001'
      and following_id = '10000000-0000-4000-8000-000000000002'
    returning follower_id::text$$,
  $$select '10000000-0000-4000-8000-000000000001'::text$$,
  'sender can unfollow'
);

select * from finish();
rollback;
