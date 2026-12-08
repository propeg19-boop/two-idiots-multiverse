# Setup & Production Deployment Guide

## 1. Local Development & Two-Browser Testing

Install dependencies and run locally:

```bash
npm install
npm run dev
```

When `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are not set, the app automatically runs against the **Local Authoritative Server** (`server/localAuthoritativeServer.ts` mounted in Vite), supporting real multi-tab, multi-browser, and LAN multi-device testing without requiring external credentials.

Run automated checks:

```bash
npm run typecheck
npm run lint
npm run test:unit
npm run build
npx playwright install chromium
npm run test:e2e
```

---

## 2. Personalizing Content & Media

Edit [`src/config/personalization.ts`](../src/config/personalization.ts) to customize:
- Game title, default player names, nicknames, and avatars
- Intro dialogue & Basketball commentary
- Doodleverse prompt pools & Round 3 custom inside-joke prompt
- UNO surprise event messages
- Universe 99 finale dialogue, memories/photos, original song URL, video URL, final birthday message, and credits

Place optional local media assets (like your recorded MP3/AAC song or photos) inside `public/personal/` (remember to keep private files out of public Git repos if deploying publicly, or upload them to the private `finale-media` Supabase Storage bucket!).

---

## 3. Production Supabase Setup

1. Create a new Supabase project at [supabase.com](https://supabase.com).
2. Enable **Anonymous Sign-Ins** in **Authentication → Providers → Anonymous Sign-Ins**.
3. Run the 4 SQL migrations in order in the Supabase SQL Editor (or via Supabase CLI `supabase db push`):
   - `supabase/migrations/001_schema.sql`
   - `supabase/migrations/002_rls.sql`
   - `supabase/migrations/003_rpc.sql`
   - `supabase/migrations/004_storage.sql`
4. Set your secret physical letter code on the Supabase Edge Function (never commit this to frontend code!):
   ```bash
   supabase secrets set FINALE_LETTER_CODE=YOUR-SECRET-CODE
   ```
5. Deploy the authoritative Edge Function:
   ```bash
   supabase functions deploy game-action
   ```
   *(Note: When deploying with Supabase CLI, ensure `shared/` is accessible or copied into `supabase/functions/_shared/` if your CLI bundles from `supabase/functions/` only.)*

---

## 4. Production Vercel Deployment

1. Push your repository to a private GitHub repo (or deploy directly with `vercel`).
2. In Vercel Project Settings → Environment Variables, set:
   - `VITE_SUPABASE_URL` = your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = your Supabase `anon` / publishable key (NEVER `service_role`!)
   - `VITE_MULTIPLAYER_MODE` = `supabase`
3. Build command: `npm run build`
4. Output directory: `dist`
5. Rehearse once from two separate devices/networks (e.g. desktop Chrome + phone on cellular data) before birthday day!
