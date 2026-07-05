// Verify the DEPLOYED app end-to-end: homepage serves, anonymous auth works,
// and the live /api/chat function returns a real model reply (proving env vars,
// Supabase, and Gemini are all wired correctly in production). Cleans up after.
//   node scripts/verify-prod.mjs https://your-app.vercel.app
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.+?)\s*$/);
  if (m && !line.trim().startsWith("#")) process.env[m[1]] = m[2];
}
const SITE = (process.argv[2] || "https://jarvis-pwa-mauve.vercel.app").replace(/\/$/, "");
const URL_ = process.env.SUPABASE_URL;
const PUB = process.env.VITE_SUPABASE_ANON_KEY;
const SECRET = process.env.SUPABASE_SERVICE_ROLE_KEY;

// 1. homepage reachable + serving the app (not a Vercel login wall)
const home = await fetch(SITE);
const html = await home.text();
const walled = html.includes("Authentication Required") || html.includes("vercel.com/sso");
console.log(`1) homepage        -> ${home.status} ${home.status === 200 && html.includes('id="root"') ? "OK (app served)" : walled ? "BLOCKED (deployment protection is ON)" : "CHECK"}`);

// 2. anonymous sign-in (client side)
const c = createClient(URL_, PUB, { auth: { persistSession: false } });
const { data: si, error: e1 } = await c.auth.signInAnonymously();
if (e1) { console.log("2) anon sign-in    -> FAIL:", e1.message); process.exit(1); }
const token = si.session.access_token;
const uid = si.user.id;
console.log("2) anon sign-in    -> OK");

// 3. hit the LIVE serverless function
const r = await fetch(`${SITE}/api/chat`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  body: JSON.stringify({ message: "Hi! Remember my name is Rodney and I research Mars missions." }),
});
let j = {};
try { j = await r.json(); } catch { j = { error: (await r.text()).slice(0, 120) }; }
console.log(`3) POST /api/chat  -> ${r.status}`);
console.log("   reply:", (j.reply || j.error || "(none)").slice(0, 180));
console.log("   memories saved:", j.savedCount);

// 4. cleanup prod test rows
try {
  const db = createClient(URL_, SECRET, { auth: { persistSession: false } });
  await db.from("messages").delete().eq("user_id", uid);
  await db.from("memories").delete().eq("user_id", uid);
  console.log("4) cleanup         -> test rows removed");
} catch (e) { console.log("4) cleanup         -> skipped:", e.message); }

console.log(
  r.status === 200 && j.reply
    ? "\nPASS: the DEPLOYED app works end-to-end. Functions + Supabase + Gemini all live in production."
    : "\nNEEDS ATTENTION: see the failing step above."
);
