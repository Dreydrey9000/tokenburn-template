import fs from "node:fs";
import readline from "node:readline";
import type { AssistantTurn } from "./types";

export interface ParsedLine {
  raw: Record<string, unknown>;
  turn: AssistantTurn | null;
}

export async function* parseJsonl(filePath: string): AsyncGenerator<ParsedLine> {
  const stream = fs.createReadStream(filePath, { encoding: "utf8" });
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line) continue;
    let raw: Record<string, unknown>;
    try {
      raw = JSON.parse(line);
    } catch {
      continue;
    }
    yield { raw, turn: extractAssistantTurn(raw) };
  }
}

function extractAssistantTurn(o: Record<string, unknown>): AssistantTurn | null {
  if (o.type !== "assistant") return null;
  const msg = o.message as Record<string, unknown> | undefined;
  if (!msg || typeof msg !== "object") return null;
  const usage = msg.usage as Record<string, unknown> | undefined;
  if (!usage) return null;
  const messageId = (msg.id as string) || (o.uuid as string);
  if (!messageId) return null;
  const sessionId = o.sessionId as string | undefined;
  if (!sessionId) return null;
  const ts = o.timestamp as string | undefined;
  if (!ts) return null;
  const model = (msg.model as string) || "unknown";

  return {
    messageId,
    sessionId,
    requestId: o.requestId as string | undefined,
    parentUuid: o.parentUuid as string | undefined,
    ts,
    model,
    isSidechain: o.isSidechain === true,
    cwd: o.cwd as string | undefined,
    usage: {
      input_tokens: numOr0(usage.input_tokens),
      output_tokens: numOr0(usage.output_tokens),
      cache_creation_input_tokens: numOr0(usage.cache_creation_input_tokens),
      cache_read_input_tokens: numOr0(usage.cache_read_input_tokens),
    },
  };
}

function numOr0(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}
