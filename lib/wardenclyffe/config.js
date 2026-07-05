// Minimal config surface consumed by the Wardenclyffe module (llm-provider.js).
// In jarvis-bot this is a large dotenv-backed config; here we expose ONLY the
// llm.* and anthropic.* fields the router actually reads, sourced from env.
//
// jarvis-pwa ships with just GEMINI_API_KEY, so the router starts (and mostly
// stays) on Gemini. Add any of these free-tier keys to the Vercel env to widen
// the cascade -- each one the router will start-cheap onto before Gemini:
//   GROQ_API_KEY · CEREBRAS_API_KEY · SAMBANOVA_API_KEY · FIREWORKS_API_KEY
//   NOVITA_API_KEY · TOGETHER_API_KEY · OPENROUTER_API_KEY · MISTRAL_API_KEY
//   DEEPSEEK_API_KEY
// With NO premium key (ANTHROPIC/OPENAI/XAI), premium tiers are simply skipped,
// so the app stays free-tier by construction.
const env = process.env;

export const config = {
  llm: {
    provider: env.LLM_PROVIDER || "gemini",
    model: env.LLM_MODEL || env.GEMINI_MODEL || "gemini-2.5-flash",
    geminiApiKey: env.GEMINI_API_KEY,
    openaiApiKey: env.OPENAI_API_KEY,
    deepseekApiKey: env.DEEPSEEK_API_KEY,
    cerebrasApiKey: env.CEREBRAS_API_KEY,
    groqApiKey: env.GROQ_API_KEY,
    openrouterApiKey: env.OPENROUTER_API_KEY,
    mistralApiKey: env.MISTRAL_API_KEY,
    togetherApiKey: env.TOGETHER_API_KEY,
    sambanovaApiKey: env.SAMBANOVA_API_KEY,
    fireworksApiKey: env.FIREWORKS_API_KEY,
    novitaApiKey: env.NOVITA_API_KEY,
    xaiApiKey: env.XAI_API_KEY,
    ollamaUrl: env.OLLAMA_URL,
    baseUrl: env.LLM_BASE_URL,
  },
  anthropic: {
    apiKey: env.ANTHROPIC_API_KEY,
    model: env.CLAUDE_MODEL,
  },
};
