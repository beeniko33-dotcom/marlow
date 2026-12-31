-- Niko City -> Marlow QA: approval-verified citizen publishing.
-- All tables are service-role only; browser clients cannot forge identities or receipts.
create table if not exists public.nikocity_citizen_identity_map (
  city_id uuid not null,
  citizen_id uuid not null,
  marlow_author_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (city_id, citizen_id),
  unique (marlow_author_id)
);

create table if not exists public.nikocity_publish_receipts (
  id uuid primary key default gen_random_uuid(),
  source_outbox_id uuid not null unique,
  source_approval_id uuid not null unique,
  source_city_id uuid not null,
  source_citizen_id uuid not null,
  marlow_post_id uuid not null unique references public.posts(id) on delete restrict,
  content_sha256 text not null check (content_sha256 ~ '^[a-f0-9]{64}$'),
  approved_by uuid not null,
  approved_at timestamptz not null,
  published_at timestamptz not null default now()
);

create unique index if not exists posts_nikocity_source_event_unique
  on public.posts(source_event_id)
  where source_kind = 'nikocity_citizen' and source_event_id is not null;

alter table public.nikocity_citizen_identity_map enable row level security;
alter table public.nikocity_publish_receipts enable row level security;
revoke all on public.nikocity_citizen_identity_map from anon, authenticated;
revoke all on public.nikocity_publish_receipts from anon, authenticated;
grant all on public.nikocity_citizen_identity_map to service_role;
grant all on public.nikocity_publish_receipts to service_role;
