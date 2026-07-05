// LLM layer -- now routed through WARDENCLYFFE, the JARVIS Mind Network's Layer-6
// hybrid escalation router. Same callLLM() interface the rest of the app uses;
// underneath, it classifies query complexity at zero cost, starts on the cheapest
// adequate provider, and escalates across up to 13 providers on quality failure.
// With only free-tier keys present it stays free-tier by construction.
//
// This is the first physical wire between jarvis-pwa (the new own-client agent
// shell) and the existing stack (Wardenclyffe L6 -> ... -> Proof of Mind L1).
// Source module: vibeswap/jarvis-bot/src/llm-provider.js (v3.1, production),
// copied verbatim to lib/wardenclyffe/ with a minimal config shim + persona stub.
import { llmChat, initProvider } from "../lib/wardenclyffe/llm-provider.js";

let inited = false;
function ensureInit() {
  if (inited) return;
  initProvider(); // sets up the primary provider + pool from env keys, once per warm instance
  inited = true;
}

export async function callLLM({ system, history, userMessage }) {
  ensureInit();

  // Anthropic Messages format -- the shape llmChat() normalizes every provider to.
  const messages = [
    ...history.map((h) => ({
      role: h.role === "assistant" ? "assistant" : "user",
      content: h.content,
    })),
    { role: "user", content: userMessage },
  ];

  const response = await llmChat({ system, messages, max_tokens: 1024 });

  const text = (response?.content || [])
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();

  return text || "Sorry, I didn't catch that. Try again?";
}
