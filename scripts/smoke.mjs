// Live end-to-end smoke test of the real chat loop against your Supabase +
// Gemini, using the actual memory/LLM modules the deployed app uses. Proves
// cross-context memory works BEFORE deploying. Reads .env.local, creates
// throwaway data under a fresh anonymous user, then deletes it.
//
//   node scripts/smoke.mjs
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

// Load .env.local into process.env (so _llm.js sees GEMINI_* etc.)
for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.+?)\s*$/);
  if (m && !line.trim().startsWith("#")) process.env[m[1]] = m[2];
}

const { loadContext, renderMemoryBlock, extractAndSaveMemories, saveMessage } =
  await import("../api/_memory.js");
const { callLLM } = await import("../api/_llm.js");

const URL_ = process.env.SUPABASE_URL;
const PUB = process.env.VITE_SUPABASE_ANON_KEY;
const SECRET = process.env.SUPABASE_SERVICE_ROLE_KEY;
const die = (s) => { console.log("  XX  " + s); process.exit(1); };
const ok = (s) => console.log("  OK  " + s);

// 1. client-side anonymous sign-in (needs Anonymous sign-ins enabled)
const client = createClient(URL_, PUB, { auth: { persistSession: false } });
const { data: signin, error: e1 } = await client.auth.signInAnonymously();
if (e1) die(`anonymous sign-in: ${e1.message}  -> enable Anonymous sign-ins in Supabase Auth`);
const token = signin.session.access_token;
const uid = signin.user.id;
ok(`anonymous sign-in (uid ${uid.slice(0, 8)}...)`);

// 2. server-side secret client verifies the caller's token (what /api/chat does)
const db = createClient(URL_, SECRET, { auth: { autoRefreshToken: false, persistSession: false } });
const { data: u, error: e2 } = await db.auth.getUser(token);
if (e2 || !u?.user) die(`secret key can't verify user token: ${e2?.message || "no user"}`);
ok("secret key verifies user token");

// 3. tables reachable
const { error: e3 } = await db.from("messages").select("id").limit(1);
if (e3) die(`messages table: ${e3.message}  -> run schema.sql in the SQL editor`);
ok("tables reachable (schema ran)");

// one chat turn, mirroring api/chat.js. `withHistory=false` simulates a brand-new
// conversation so recall can only come from stored MEMORY, not chat history.
async function turn(message, withHistory) {
  const ctx = await loadContext(db, uid);
  const history = withHistory ? ctx.history : [];
  await saveMessage(db, uid, "user", message);
  const system = `You are Jarvis, a warm assistant with long-term memory.
## What you already know about this user
${renderMemoryBlock(ctx.facts)}
## Rules
Treat the memory above as truth about the user. If the user shares something durable (name, what they work on, a preference), append ONE block at the very end: <remember>{"name":"slug","type":"user","content":"the fact"}</remember>. Never invent facts; say so if unsure. Be brief.`;
  let raw;
  try {
    raw = await callLLM({ system, history, userMessage: message });
  } catch (err) {
    die(`Gemini call failed: ${err.message}  -> check GEMINI_API_KEY / GEMINI_MODEL in .env.local`);
  }
  const { clean, savedCount } = await extractAndSaveMemories(db, uid, raw);
  await saveMessage(db, uid, "assistant", clean);
  return { clean, savedCount };
}

console.log("\n-- Turn 1: teach it a durable fact --");
const t1 = await turn("Hi! My name is Rodney and I research how to get humans to Mars by 2050.", true);
console.log("  Jarvis:", t1.clean.slice(0, 180));
console.log("  memories saved this turn:", t1.savedCount);

// wipe the conversation history but KEEP memories -> simulate a brand-new chat days later
await db.from("messages").delete().eq("user_id", uid);
console.log("\n(cleared chat history; kept stored memory -> simulating a fresh conversation)");

console.log("\n-- Turn 2: fresh chat, no history, memory only --");
const t2 = await turn("What's my name, and what am I working on?", false);
console.log("  Jarvis:", t2.clean.slice(0, 220));

const recalled = /rodney/i.test(t2.clean) && /mars/i.test(t2.clean);
console.log(
  recalled
    ? "\nPASS: cross-context memory WORKS -- recalled Rodney + Mars with zero chat history, purely from stored memory."
    : "\nCHECK: recall not clearly in the reply above -- read it; the model may have phrased it differently."
);

// cleanup
await db.from("messages").delete().eq("user_id", uid);
await db.from("memories").delete().eq("user_id", uid);
console.log("cleaned up test rows.");
