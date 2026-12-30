-- Add source metadata so citizen-authored simulation updates are attributable and idempotent.
alter table public.posts
 add column if not exists source_kind text not null default 'member',
 add column if not exists source_city_id uuid,
 add column if not exists source_citizen_id uuid,
 add column if not exists source_citizen_name text,
 add column if not exists source_event_id uuid;

alter table public.posts drop constraint if exists posts_source_kind_check;
alter table public.posts add constraint posts_source_kind_check
 check(source_kind in ('member','nikocity_citizen'));

create unique index if not exists posts_city_source_event_unique
 on public.posts(source_city_id,source_event_id)
 where source_kind='nikocity_citizen' and source_city_id is not null and source_event_id is not null;

create index if not exists posts_source_city_created_idx
 on public.posts(source_city_id,created_at desc)
 where source_kind='nikocity_citizen';
