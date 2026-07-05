# Supabase setup for Jarvis PWA

You need three things out of Supabase: the two tables (created by `schema.sql`),
**anonymous sign-ins enabled**, and three credentials. ~5 minutes.

## 1. Create the project
1. Go to **supabase.com** and sign in (GitHub login is easiest).
2. **New project**. Pick/create an org, name it `jarvis`, set a database
   password (save it somewhere; the app doesn't use it directly), choose a region
   close to the user, Free plan. **Create**.
3. Wait ~2 min for it to finish provisioning.

## 2. Create the tables
1. Left sidebar -> **SQL Editor** -> **New query**.
2. Open `supabase/schema.sql` from this repo, copy the whole file, paste it in.
3. **Run** (or Ctrl/Cmd+Enter). You should see "Success. No rows returned."
4. Sanity check: left sidebar -> **Table Editor** -> you should now see two
   tables, `memories` and `messages`.

## 3. Enable Anonymous sign-ins  (REQUIRED -- do not skip)
This is what lets a non-technical user get a stable identity with no signup. If
it's off, the app fails on first load with an auth error.

1. Left sidebar -> **Authentication** -> **Sign In / Providers**
   (may be labeled **Providers** or **Settings** depending on version).
2. Find **Anonymous sign-ins** and toggle it **ON**. Save.

## 4. Grab the three credentials
Left sidebar -> **Project Settings** (gear icon) -> **API**.

Copy these three values:

| Supabase field | Goes into env var(s) |
|---|---|
| **Project URL** | `VITE_SUPABASE_URL` **and** `SUPABASE_URL` (same value in both) |
| **anon** / **public** key | `VITE_SUPABASE_ANON_KEY` |
| **service_role** key (click to reveal; it's secret) | `SUPABASE_SERVICE_ROLE_KEY` |

Newer Supabase projects may show **"publishable"** and **"secret"** keys instead
of anon/service_role -- they map the same way: publishable -> the `VITE_ANON`
client key, secret -> the `SERVICE_ROLE` server key.

## Two gotchas
- **Never** put the `service_role` / secret key into a `VITE_` variable. `VITE_`
  vars are bundled into the browser; that key must stay server-side only. It goes
  in Vercel's env vars for `/api/chat` and nowhere else.
- The `VITE_` client vars are baked in **at build time**. Set all env vars in
  Vercel **before** deploying (or redeploy after adding them), or the browser
  bundle ships with empty Supabase config.

That's the whole Supabase side. The rest (Gemini key, Vercel deploy) is in
`../SETUP.md`.
