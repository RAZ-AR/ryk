export const MAX_VOICE_SECONDS = 15;
/** Ниже лимита тела server action (1 МБ) с запасом на multipart. */
export const MAX_VOICE_BYTES = 900 * 1024;
// shortcut: байты лежат в Postgres (~100 КБ на голос), переносить в Storage, когда их станут тысячи.
export const VOICE_REACTIONS = ["🦆", "😂", "🫡"] as const;
