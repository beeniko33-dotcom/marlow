-- Prevent concurrent or retried publisher calls from creating duplicate AI-simulated citizen posts.
-- The source outbox event is the stable idempotency key for a Niko City publication.
create unique index if not exists posts_nikocity_source_event_unique
  on public.posts (source_event_id)
  where source_kind = 'nikocity_citizen'
    and source_event_id is not null;
