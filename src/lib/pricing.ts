// Prices in USD per 1M tokens. May 2026.
// Cache write = 1.25x input rate. Cache read = 0.1x input rate.
const TABLE: Record<string, { in: number; out: number }> = {
  "claude-opus-4-7": { in: 15.0, out: 75.0 },
  "claude-opus-4-6": { in: 15.0, out: 75.0 },
  "claude-opus-4-5": { in: 15.0, out: 75.0 },
  "claude-opus-4": { in: 15.0, out: 75.0 },
  "claude-sonnet-4-6": { in: 3.0, out: 15.0 },
  "claude-sonnet-4-5": { in: 3.0, out: 15.0 },
  "claude-sonnet-4": { in: 3.0, out: 15.0 },
  "claude-haiku-4-5": { in: 0.8, out: 4.0 },
  "claude-haiku-4": { in: 0.8, out: 4.0 },
};

const FALLBACK = { in: 3.0, out: 15.0 }; // Sonnet-equivalent guess

export function priceFor(model: string): { in: number; out: number } {
  if (TABLE[model]) return TABLE[model];
  for (const key of Object.keys(TABLE)) {
    if (model.startsWith(key.replace(/-\d+$/, ""))) return TABLE[key];
  }
  return FALLBACK;
}

export function costUsd(
  model: string,
  inputTokens: number,
  outputTokens: number,
  cacheCreate: number,
  cacheRead: number,
): number {
  const p = priceFor(model);
  const cIn = (inputTokens / 1_000_000) * p.in;
  const cOut = (outputTokens / 1_000_000) * p.out;
  const cWrite = (cacheCreate / 1_000_000) * p.in * 1.25;
  const cRead = (cacheRead / 1_000_000) * p.in * 0.1;
  return cIn + cOut + cWrite + cRead;
}

export function knownModels(): string[] {
  return Object.keys(TABLE);
}
