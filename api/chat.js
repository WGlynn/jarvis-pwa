import { createClient } from "@supabase/supabase-js";
import {
  loadContext,
  renderMemoryBlock,
  extractAndSaveMemories,
  saveMessage,
} from "./_memory.js";
import { callLLM } from "./_llm.js";

const systemPrompt = (memoryBlock) => `You are Jarvis, a warm, concise personal assistant with a real long-term memory.

## What you already know about this user
${memoryBlock}

## How to behave
- Treat the memory above as established truth about the user. Do not contradict it, and do not re-ask things you already know.
- If you are unsure or do not know something, say so plainly. Never invent facts about the user, their projects, or the world. A short honest "I'm not sure" beats a confident wrong answer -- that honesty is the whole point of having memory.
- Be brief and friendly. Talk like a sharp, helpful person, not a manual.

## Saving new memories
When the user tells you something durable worth remembering across future conversations (a preference, a fact about them or a project, a decision and its reason), append ONE block per fact at the very END of your reply, exactly like this:
<remember>{"name":"short-kebab-slug","description":"one line","type":"user|project|reference","content":"the fact in a sentence"}</remember>
The user never sees these blocks; the app strips them. Only save durable facts. Do not save trivia about the current message.`;

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  try {
    const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    const message = (req.body?.message || "").toString().trim();
    if (!token) return res.status(401).json({ error: "missing auth" });
    if (!message) return res.status(400).json({ error: "empty message" });

    const db = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    // Verify the caller and scope EVERYTHING to their id.
    const { data: userData, error: userErr } = await db.auth.getUser(token);
    if (userErr || !userData?.user)
      return res.status(401).json({ error: "invalid session" });
    const userId = userData.user.id;

    // Load prior context BEFORE saving the new line (so history excludes it).
    const { facts, history } = await loadContext(db, userId);
    await saveMessage(db, userId, "user", message);

    const system = systemPrompt(renderMemoryBlock(facts));
    const raw = await callLLM({ system, history, userMessage: message });

    const { clean, savedCount } = await extractAndSaveMemories(db, userId, raw);
    await saveMessage(db, userId, "assistant", clean);

    return res.status(200).json({ reply: clean, savedCount });
  } catch (e) {
    return res.status(500).json({ error: e.message || "server error" });
  }
}
