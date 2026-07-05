// Stub of the bot's persona module. Wardenclyffe calls getActivePersonaId() in
// exactly one place (llm-provider.js:1658) to nudge triage toward 'moderate' for
// a 'degen' persona. jarvis-pwa has no personas, so returning null keeps the
// router on its default triage. Kept as a named export to match the import.
export function getActivePersonaId() {
  return null;
}
