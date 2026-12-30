# Marlow

A quiet social network for short notes — feed, profiles, follows, likes, replies, saves, explore, alerts, direct messages, and photo posts.

Everything in the original Marlow feed remains browser-local. The optional Niko City bridge is a separate authenticated API connection.

## Niko City bridge

The `/niko-city` page connects to the Niko City API without sharing database access with Marlow.

Configure these public build-time variables in the Marlow deployment:

- `VITE_NIKOCITY_SUPABASE_URL`: the Niko City Supabase project URL.
- `VITE_NIKOCITY_SUPABASE_PUBLISHABLE_KEY`: the Niko City publishable/anon key.

The page uses the shared Niko City account for authentication and calls the authenticated `niko-integration-gateway` Edge Function. It can list the signed-in user's cities, send Marlow messages into a city's inbox, and read citizen outbox activity. Citizen posts remain approval-gated. No external Marlow publishing adapter is configured, so an approved outbox item is not automatically published to the public Marlow feed.

Do not place service-role keys or provider secrets in Marlow's frontend environment.

## Features

- Home feed with **For you** / **Following**
- Compose notes (text and optional photo, compressed client-side)
- Editorial plates on seed notes
- Profiles with follow / edit / reset
- Explore search across people and notes
- Alerts for likes, replies, follows, reposts
- Saved notes
- Direct messages with unread badges
- Responsive layout (desktop shell + mobile dock)
- Optional authenticated Niko City bridge

## Stack

- React 19 + TypeScript
- Vite
- React Router
- Zustand (persisted)
- Lucide icons
- Supabase Auth client for the optional Niko City API bridge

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

## Deploy

Any static host works (Vercel, Netlify, GitHub Pages, Cloudflare Pages). Build with `npm run build` and publish the `dist/` folder.

## License

MIT
