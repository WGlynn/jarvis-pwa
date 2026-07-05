# Setup + how it works (for the person deploying)

## What it is
A standalone PWA (React + Vite) with a serverless brain (`/api/chat`) and
server-side memory (Supabase). We own the whole client, so persistence is
**mechanical**: every turn the server loads the user's memory + recent history
and injects them into the model's context *before* it runs. It does not depend
on the model choosing to remember. That is the anti-hallucination guarantee the
Claude-mobile paths could not give us.

```
Phone (PWA)  ->  /api/chat (Vercel serverless)  ->  Gemini (free tier)
                       |  loads + injects memory every turn (mechanical)
                       v
                  Supabase (Postgres): memories + messages, per anonymous user
```

## Honest status
- **Built + locally verified:** the frontend builds, and the memory core
  (`api/_memory.js`) passes unit tests (`npm test`) for parse / strip / upsert /
  malformed-skip.
- **NOT yet run end-to-end:** the live chat loop needs your Supabase project +
  Gemini key + a deploy. It has not talked to a real model or DB yet. The steps
  below get it there.
- Model default is `gemini-2.5-flash` (free tier). Swap providers by editing
  only `api/_llm.js`.
- iOS home-screen icon uses `public/icon.svg`. For a crisper iOS icon, drop in a
  180x180 and 512x512 PNG later; not required to ship.

## Deploy (one time)

### 1. Supabase
1. Create a project at supabase.com.
2. SQL editor -> paste `supabase/schema.sql` -> Run.
3. Authentication -> Providers/Settings -> **enable Anonymous sign-ins**
   (required, or the app can't create identities).
4. Project settings -> API -> copy: Project URL, `anon` public key, and
   `service_role` key.

### 2. Gemini key
Get a free API key at Google AI Studio (aistudio.google.com) -> API keys.

### 3. Vercel
1. Push this folder to a GitHub repo, then Import it at vercel.com (framework:
   Vite, it auto-detects; `/api` deploys as serverless functions automatically).
2. Set Environment Variables (from `.env.example`):
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (client)
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL` (server)
3. Deploy. Send the resulting URL to the user; they Add-to-Home-Screen it.

### Local dev
`cp .env.example .env.local`, fill it in, then `vercel dev` (runs the web app
+ the `/api` functions together). Plain `npm run dev` serves the UI but not the
`/api/chat` function.

## Security notes
- The browser only ever holds the Supabase **anon** key + URL (safe by design;
  Row-Level Security scopes every row to `auth.uid()`).
- The `service_role` key and the Gemini key live **only** in Vercel server env
  vars, never in the bundle. `/api/chat` verifies the caller's JWT and scopes all
  reads/writes to that user id.
- `.env*` is gitignored. Never commit real keys.

## Next steps (not blocking v1)
- Relevance scoring on memory once a user has many facts (v1 injects all, capped).
- Streaming responses. Email magic-link to make memory portable across devices.
- Swap `api/_llm.js` to Claude for top-quality answers if you want to fund it.
