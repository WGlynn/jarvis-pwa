// The memory core -- the whole point of Jarvis.
//
// Every turn, the server UNCONDITIONALLY loads the user's stored memory and
// recent history and injects them into the model's context. Persistence is
// MECHANICAL: it does not depend on the model choosing to "remember." That is
// what stops the hallucination-at-depth that happens once a conversation gets
// long or a brand-new chat starts with no context.

const MAX_FACTS = 100; // hard cap of facts injected per turn (facts are short)
const MAX_HISTORY = 24; // recent messages injected per turn
const REMEMBER_RE = /<remember>\s*([\s\S]*?)\s*<\/remember>/gi;
const VALID_TYPES = ["user", "feedback", "project", "reference", "note"];

// Load everything the model needs BEFORE this turn runs. Called before the new
// user message is saved, so `history` is the prior conversation, not the current line.
export async function loadContext(db, userId) {
  const [facts, history] = await Promise.all([
    db
      .from("memories")
      .select("name,type,content,updated_at")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(MAX_FACTS),
    db
      .from("messages")
      .select("role,content,created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(MAX_HISTORY),
  ]);
  return {
    facts: facts.data || [],
    history: (history.data || []).reverse(), // back to chronological order
  };
}

export function renderMemoryBlock(facts) {
  if (!facts.length) {
    return "(nothing stored yet -- save durable facts as you learn them)";
  }
  return facts.map((f) => `- (${f.type || "note"}) ${f.name}: ${f.content}`).join("\n");
}

// Pull <remember>{...}</remember> blocks out of the model reply, persist them
// (upsert on name so re-remembering updates instead of duplicating), and return
// the cleaned text the user should actually see.
export async function extractAndSaveMemories(db, userId, reply) {
  const saves = [];
  let m;
  REMEMBER_RE.lastIndex = 0;
  while ((m = REMEMBER_RE.exec(reply)) !== null) {
    let obj;
    try {
      obj = JSON.parse(m[1]);
    } catch {
      continue;
    }
    if (!obj || !obj.name || !obj.content) continue;
    saves.push({
      user_id: userId,
      name: String(obj.name).slice(0, 120),
      description: String(obj.description || "").slice(0, 300),
      type: VALID_TYPES.includes(obj.type) ? obj.type : "note",
      content: String(obj.content).slice(0, 4000),
      updated_at: new Date().toISOString(),
    });
  }
  if (saves.length) {
    await db.from("memories").upsert(saves, { onConflict: "user_id,name" });
  }
  const clean = reply.replace(REMEMBER_RE, "").trim();
  return { clean, savedCount: saves.length };
}

export async function saveMessage(db, userId, role, content) {
  await db.from("messages").insert({ user_id: userId, role, content });
}

// exported for unit testing without a live DB
export const _internal = { REMEMBER_RE, VALID_TYPES, MAX_FACTS, MAX_HISTORY };
