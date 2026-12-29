# Marlow backend foundation

## Verified starting point

The canonical product repository is `beeniko33-dotcom/marlow`. The current app is React 19 + TypeScript + Vite + React Router + Zustand. Its social state is persisted to browser `localStorage` under `marlow-v1`; it is a single-browser prototype, not a shared multi-user network.

The current source contains home/feed, explore, profile, saved posts, alerts, message list and thread screens. The seed people and sample posts are demo data.

## Architecture decision

- Keep Marlow independent from Jarvis/Niko runtime and data.
- Use Supabase Auth + Postgres + RLS for the first backend, subject to a dedicated Marlow project being provisioned.
- Keep the existing Jarvis/Niko QA databases untouched. They are shared with other product domains and are not a Marlow database.
- Do not expose a service-role key in browser code.
- Do not enable public media storage until post/profile privacy is enforced through signed access.
- Keep deployment, paid services, live payments and production changes disabled pending explicit approval.

## Database baseline

`database/schema.sql` is a source baseline, not an applied migration. It includes profiles, follow requests, posts, likes, comments, saves, reposts, direct/group conversations, messages, notifications, blocks and reports. RLS is enabled for every exposed table. Authorization helpers live in a non-exposed `private` schema and derive the viewer from `auth.uid()`.

Before applying:
1. Create a dedicated Marlow Supabase project in the user's chosen organization.
2. Generate a timestamped migration using the Supabase CLI, move/review the baseline into it, and test it against a disposable local Supabase stack.
3. Run Supabase security/performance advisors and RLS tests with two distinct test users.
4. Configure Auth redirect URLs and email confirmation.
5. Create a private media bucket with policies that preserve post visibility; then wire signed URLs.
6. Connect the React app with a publishable key only.

## Follow-request integrity review

The follow-request update policy is intentionally narrow: only the recipient can respond to a pending request, and the response must end in `accepted` or `rejected`. A database trigger makes `follower_id` and `following_id` immutable and prevents changing a completed request. This closes a row-reassignment path that a broad recipient-side UPDATE policy would otherwise permit.

This is a source-baseline hardening change only. It has not been applied to the live Marlow Supabase project. A pgTAP regression script is included at `database/tests/follow-request-rls.sql`. It covers: recipient accepts/rejects a pending request; sender and unrelated user cannot update; recipient cannot change either participant ID; completed request cannot be reopened; and sender can unfollow. The script is not yet wired to a Supabase CLI test configuration and has not been executed. Before rollout, run it against a disposable local Supabase stack, run `supabase test db` and the Security Advisor, and only then prepare a migration.

## Remaining implementation phases

1. Auth/session screens and route guards.
2. Replace demo/localStorage social store with typed Supabase queries and realtime subscriptions.
3. Migrate every screen to authenticated user IDs; remove the hard-coded `me` identity and seed content from production paths.
4. Media upload and signed delivery.
5. Conversation membership/invite flow and unread/read receipts.
6. Blocking, reporting, moderation review and account privacy controls.
7. Accessibility, responsive QA, two-user isolation tests, backup/recovery and deployment certification.

## Current status

This branch adds the backend data model and security baseline only. It does not connect the frontend, apply a database migration, provision storage, create a Supabase project, or deploy a website. Do not describe Marlow as production-ready until those checks pass.
