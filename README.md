# Marlow

A quiet social network for short notes — feed, profiles, follows, likes, replies, saves, explore, alerts, direct messages, and photo posts.

Everything lives in your browser (`localStorage`). No backend required.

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

## Stack

- React 19 + TypeScript
- Vite
- React Router
- Zustand (persisted)
- Lucide icons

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
