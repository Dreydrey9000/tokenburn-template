import type { Injection, InjectionKind } from "./types";

interface RawLine {
  type?: string;
  sessionId?: string;
  timestamp?: string;
  attachment?: {
    type?: string;
    hookName?: string;
    hookEvent?: string;
    toolUseID?: string;
    content?: string;
  };
  toolUseResult?: unknown;
  message?: { role?: string; content?: unknown };
  slug?: string;
  cwd?: string;
}

const FUNCTION_DEF_MARKER = "<functions>";
const SKILL_TAG = /<command-name>([^<]+)<\/command-name>/;

export function classifyInjection(line: RawLine): Injection | null {
  const sessionId = line.sessionId;
  const ts = line.timestamp;
  if (!sessionId || !ts) return null;

  if (line.type === "attachment" && line.attachment) {
    const att = line.attachment;
    const content = typeof att.content === "string" ? att.content : "";
    const bytes = byteLen(content);

    if (att.type === "hook_success" || att.hookEvent) {
      return makeInj({
        sessionId,
        ts,
        kind: "hook",
        name: att.hookName || att.hookEvent || "(unnamed-hook)",
        bytes,
        toolUseId: att.toolUseID,
        hookEvent: att.hookEvent,
      });
    }

    if (line.slug) {
      return makeInj({ sessionId, ts, kind: "skill_inject", name: line.slug, bytes });
    }

    if (att.type === "tool_use_result" || att.type === "tool_result") {
      return makeInj({ sessionId, ts, kind: "tool_result", name: att.type, bytes, toolUseId: att.toolUseID });
    }

    return makeInj({ sessionId, ts, kind: "unknown", name: att.type || "(attachment)", bytes });
  }

  if (line.type === "system") {
    const c = stringifyContent(line.message?.content);
    const bytes = byteLen(c);
    if (c.includes(FUNCTION_DEF_MARKER)) {
      const fnCount = (c.match(/<function>/g) || []).length;
      return makeInj({ sessionId, ts, kind: "mcp_tool_list", name: `${fnCount}-tools`, bytes });
    }
    return makeInj({ sessionId, ts, kind: "system", name: "system-msg", bytes });
  }

  if (line.type === "user" && line.message) {
    const c = stringifyContent(line.message.content);
    const m = c.match(SKILL_TAG);
    if (m) return makeInj({ sessionId, ts, kind: "skill_inject", name: m[1], bytes: byteLen(c) });
    return null;
  }

  return null;
}

function makeInj(args: {
  sessionId: string;
  ts: string;
  kind: InjectionKind;
  name: string;
  bytes: number;
  toolUseId?: string;
  hookEvent?: string;
}): Injection {
  return {
    sessionId: args.sessionId,
    ts: args.ts,
    kind: args.kind,
    name: args.name,
    bytes: args.bytes,
    estTokens: Math.round(args.bytes / 4),
    toolUseId: args.toolUseId,
    hookEvent: args.hookEvent,
  };
}

function byteLen(s: string): number {
  return Buffer.byteLength(s, "utf8");
}

function stringifyContent(c: unknown): string {
  if (typeof c === "string") return c;
  if (Array.isArray(c)) {
    return c
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part) return String((part as { text: unknown }).text);
        return JSON.stringify(part);
      })
      .join("\n");
  }
  if (c == null) return "";
  return JSON.stringify(c);
}
