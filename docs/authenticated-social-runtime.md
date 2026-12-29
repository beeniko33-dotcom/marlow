# Marlow Supabase integration

## Client and authentication

The browser client is created in `src/lib/supabase.ts` using `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. The Supabase JS SDK is pinned to 2.121.0. The client enables session persistence, automatic token refresh, URL callback detection, and PKCE.

The auth state is initialized in `src/lib/auth.ts`. Sign-up stores only the display name in user metadata; the existing database trigger creates the corresponding profile row. The frontend never trusts user metadata for authorization. Profile ownership and all social actions are enforced with `auth.uid()` and RLS.

Password recovery uses `resetPasswordForEmail`, handles the recovery session event, and calls `updateUser` to set the new password.

## Social data mapping

| UI feature | Supabase table |
|---|---|
| Profiles | `profiles` |
| Follow graph | `follows` |
| Notes and photos | `posts` + private `marlow-media` bucket |
| Likes | `post_likes` |
| Replies | `comments` |
| Reposts | `reposts` |
| Saved notes | `saved_posts` |
| Direct conversations | `conversations`, `conversation_members`, `messages` |
| Alerts | `notifications` |

Zustand is now an in-memory view cache. It no longer seeds demo users or writes social records to localStorage. Supabase Auth owns its own browser session storage.

## Conversation privacy and alerts

The runtime migration adds a private helper that lets a conversation participant read the other membership rows only for conversations they belong to. A participant may update only their own `last_read_at` cursor. Messages are visible only to conversation members.

The database emits a notification for each new message. Social notification triggers for follows, likes, and comments remain database-side. The app subscribes to message and recipient-scoped notification changes through Supabase Realtime.

## Private media

The `marlow-media` bucket is private. Uploads must be under the authenticated user's UUID folder and are limited to JPEG, PNG, and WebP images up to 5 MiB. Read access is limited to the owner or users who can view the associated post. The client requests short-lived signed URLs.

## Verification and remaining release gates

- Dedicated Supabase project: `hzmwyanqyftyiumcbxcm`.
- Runtime migration applied through Supabase migration tooling.
- Security Advisor: no findings after the migration.
- Health Advisor: no findings after the migration.
- Two-identity rollback-only SQL smoke test passed against the live project; test fixtures were rolled back.
- Frontend CI build and browser-level auth flow still need to run on this branch.
- Actual email delivery and confirmation/recovery redirects require a deployed QA origin and configured Supabase Auth URL/email settings.
- Do not deploy or merge until CI and browser acceptance pass.
