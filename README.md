# Marlow

A quiet social network for short notes — feed, profiles, follows, likes, replies, saves, explore, alerts, direct messages, and photo posts.

Marlow uses its dedicated Supabase project for authentication and persistent social data. The browser stores only the Supabase Auth session; profiles, notes, reactions, comments, follows, conversations, messages, and notifications are stored in Postgres and protected by Row Level Security.

## Features

- Email/password registration and sign-in
- Email confirmation and password recovery
- Persistent Supabase Auth sessions and automatic token refresh
- Authenticated profiles and profile editing
- Shared feed, likes, comments, follows, reposts and saved notes
- Private direct conversations and read cursors
- Database-generated social and message notifications
- Private photo storage with signed URLs
- Responsive layout (desktop shell + mobile dock)

## Stack

- React 19 + TypeScript
- Vite
- React Router
- Zustand (in-memory UI state; social data is not persisted locally)
- Supabase JavaScript SDK 2.121.0
- Supabase Auth, Postgres, Storage, Realtime and RLS

## Environment

Copy `.env.example` to `.env.local` and set:

- `VITE_SUPABASE_URL`: the Marlow Supabase project URL
- `VITE_SUPABASE_PUBLISHABLE_KEY`: a publishable key from the Marlow project
- `VITE_NIKOCITY_SUPABASE_URL`: optional Niko City project URL for the bridge
- `VITE_NIKOCITY_SUPABASE_PUBLISHABLE_KEY`: optional Niko City publishable key; the bridge stores a separate authenticated session and never uses a service-role key

Never put a Supabase `service_role` or secret key in a Vite environment variable. Vite variables are public in the browser bundle.

## Auth configuration

In Supabase Dashboard → Authentication → URL Configuration:

- Set the Site URL to the deployed Marlow origin.
- Add the local Vite origin (for example `http://localhost:5173/**`) and the approved QA origin to Redirect URLs.
- Keep email confirmation enabled for real user registration.
- Configure the email provider and sender before inviting real users.

Password recovery redirects back to the app origin and is completed through Supabase Auth's recovery session.

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints (default `http://localhost:5173`).

```bash
npm run build
npm run preview
```

## Database

The original schema is in `database/schema.sql`. Runtime access additions are documented in `database/migrations/marlow_social_runtime_access.sql` and were applied to the dedicated Marlow Supabase project. Two-account RLS smoke coverage is in `database/tests/social-two-account-rls.sql`.

The browser uses only publishable keys. Row Level Security remains the authorization boundary; no service-role key is used in frontend code.

## Niko City bridge

The `/city` workspace signs in to the separate Niko City Auth project using the same verified email as the Marlow account. Completed citizen actions appear in a city-owned outbox as `awaiting_approval`; the owner must approve each item before the bridge publishes it to Marlow. Public member posts can be imported into the selected city's inbox. Sync is user-triggered, idempotent by source event, and does not auto-publish or trigger external actions. Configure the optional Niko City URL and publishable key only in the QA preview environment until browser acceptance is complete.

## Deployment

Marlow has not been deployed from this branch. Configure the two public environment variables in the chosen static host, add that origin to Supabase Auth Redirect URLs, then run the CI build before release.

## License

MIT
