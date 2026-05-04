export type ModelId = string;

export interface UsageBlock {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
}

export interface AssistantTurn {
  messageId: string;
  sessionId: string;
  requestId?: string;
  parentUuid?: string;
  ts: string;
  model: ModelId;
  isSidechain: boolean;
  cwd?: string;
  usage: UsageBlock;
}

export type InjectionKind =
  | "hook"
  | "skill_inject"
  | "mcp_tool_list"
  | "tool_result"
  | "system"
  | "user_attachment"
  | "unknown";

export interface Injection {
  sessionId: string;
  ts: string;
  kind: InjectionKind;
  name: string;
  bytes: number;
  estTokens: number;
  toolUseId?: string;
  hookEvent?: string;
}

export interface SessionRollup {
  sessionId: string;
  cwd?: string;
  projectSlug: string;
  startedAt: string;
  endedAt: string;
  messageCount: number;
  totalCostUsd: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCacheCreate: number;
  totalCacheRead: number;
}
