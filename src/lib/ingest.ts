import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { parseJsonl } from "./parser";
import { classifyInjection } from "./attribute";
import { costUsd } from "./pricing";
import { getDb, projectSlugFromCwd } from "./db";
import type { AssistantTurn, Injection } from "./types";

const CLAUDE_PROJECTS = path.join(os.homedir(), ".claude", "projects");

export interface IngestStats {
  filesScanned: number;
  filesNew: number;
  turnsAdded: number;
  injectionsAdded: number;
  errors: number;
  durationMs: number;
}

export function defaultLogsRoot(): string {
  return CLAUDE_PROJECTS;
}

function* walkJsonl(root: string): Generator<string> {
  if (!fs.existsSync(root)) return;
  const stack: string[] = [root];
  while (stack.length) {
    const dir = stack.pop();
    if (!dir) break;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) stack.push(full);
      else if (e.isFile() && full.endsWith(".jsonl")) yield full;
    }
  }
}

interface FileBatch {
  turns: AssistantTurn[];
  injections: Injection[];
}

async function readFileBatch(filePath: string): Promise<FileBatch> {
  const turns: AssistantTurn[] = [];
  const injections: Injection[] = [];
  for await (const { raw, turn } of parseJsonl(filePath)) {
    if (turn) turns.push(turn);
    const inj = classifyInjection(raw as never);
    if (inj && inj.bytes > 0) injections.push(inj);
  }
  return { turns, injections };
}

export async function ingestAll(opts?: { root?: string; force?: boolean }): Promise<IngestStats> {
  const start = Date.now();
  const root = opts?.root ?? CLAUDE_PROJECTS;
  const db = getDb();
  const stats: IngestStats = {
    filesScanned: 0,
    filesNew: 0,
    turnsAdded: 0,
    injectionsAdded: 0,
    errors: 0,
    durationMs: 0,
  };

  const seenStmt = db.prepare("SELECT mtime_ms, size_bytes FROM ingest_files WHERE file_path = ?");
  const upsertFile = db.prepare(
    "INSERT INTO ingest_files (file_path, mtime_ms, size_bytes, ingested_at) VALUES (?, ?, ?, ?) ON CONFLICT(file_path) DO UPDATE SET mtime_ms = excluded.mtime_ms, size_bytes = excluded.size_bytes, ingested_at = excluded.ingested_at",
  );
  const insertTurn = db.prepare(
    `INSERT INTO turns (message_id, session_id, request_id, parent_uuid, ts, model, input_tokens, output_tokens, cache_create_tokens, cache_read_tokens, cost_usd, is_sidechain)
     VALUES (@message_id, @session_id, @request_id, @parent_uuid, @ts, @model, @input_tokens, @output_tokens, @cache_create_tokens, @cache_read_tokens, @cost_usd, @is_sidechain)
     ON CONFLICT(message_id) DO NOTHING`,
  );
  const insertInj = db.prepare(
    `INSERT INTO injections (session_id, ts, kind, name, bytes, est_tokens, tool_use_id, hook_event)
     VALUES (@session_id, @ts, @kind, @name, @bytes, @est_tokens, @tool_use_id, @hook_event)`,
  );
  const upsertSession = db.prepare(
    `INSERT INTO sessions (session_id, cwd, project_slug, started_at, ended_at, message_count, total_cost_usd, total_input_tokens, total_output_tokens, total_cache_create, total_cache_read)
     VALUES (@session_id, @cwd, @project_slug, @ts, @ts, 1, @cost_usd, @in, @out, @cc, @cr)
     ON CONFLICT(session_id) DO UPDATE SET
       cwd = COALESCE(excluded.cwd, sessions.cwd),
       project_slug = COALESCE(excluded.project_slug, sessions.project_slug),
       started_at = MIN(sessions.started_at, excluded.started_at),
       ended_at = MAX(sessions.ended_at, excluded.ended_at),
       message_count = sessions.message_count + 1,
       total_cost_usd = sessions.total_cost_usd + excluded.total_cost_usd,
       total_input_tokens = sessions.total_input_tokens + excluded.total_input_tokens,
       total_output_tokens = sessions.total_output_tokens + excluded.total_output_tokens,
       total_cache_create = sessions.total_cache_create + excluded.total_cache_create,
       total_cache_read = sessions.total_cache_read + excluded.total_cache_read`,
  );

  const applyBatch = db.transaction((batch: FileBatch) => {
    let turnsAdded = 0;
    for (const turn of batch.turns) {
      const cost = costUsd(
        turn.model,
        turn.usage.input_tokens,
        turn.usage.output_tokens,
        turn.usage.cache_creation_input_tokens || 0,
        turn.usage.cache_read_input_tokens || 0,
      );
      const result = insertTurn.run({
        message_id: turn.messageId,
        session_id: turn.sessionId,
        request_id: turn.requestId ?? null,
        parent_uuid: turn.parentUuid ?? null,
        ts: turn.ts,
        model: turn.model,
        input_tokens: turn.usage.input_tokens,
        output_tokens: turn.usage.output_tokens,
        cache_create_tokens: turn.usage.cache_creation_input_tokens || 0,
        cache_read_tokens: turn.usage.cache_read_input_tokens || 0,
        cost_usd: cost,
        is_sidechain: turn.isSidechain ? 1 : 0,
      });
      if (result.changes > 0) {
        turnsAdded += 1;
        upsertSession.run({
          session_id: turn.sessionId,
          cwd: turn.cwd ?? null,
          project_slug: projectSlugFromCwd(turn.cwd),
          ts: turn.ts,
          cost_usd: cost,
          in: turn.usage.input_tokens,
          out: turn.usage.output_tokens,
          cc: turn.usage.cache_creation_input_tokens || 0,
          cr: turn.usage.cache_read_input_tokens || 0,
        });
      }
    }
    let injAdded = 0;
    for (const inj of batch.injections) {
      insertInj.run({
        session_id: inj.sessionId,
        ts: inj.ts,
        kind: inj.kind,
        name: inj.name,
        bytes: inj.bytes,
        est_tokens: inj.estTokens,
        tool_use_id: inj.toolUseId ?? null,
        hook_event: inj.hookEvent ?? null,
      });
      injAdded += 1;
    }
    return { turnsAdded, injAdded };
  });

  for (const file of walkJsonl(root)) {
    stats.filesScanned += 1;
    let st: fs.Stats;
    try {
      st = fs.statSync(file);
    } catch {
      stats.errors += 1;
      continue;
    }
    const seen = seenStmt.get(file) as { mtime_ms: number; size_bytes: number } | undefined;
    if (!opts?.force && seen && seen.mtime_ms === st.mtimeMs && seen.size_bytes === st.size) continue;
    stats.filesNew += 1;
    try {
      const batch = await readFileBatch(file);
      const r = applyBatch(batch);
      stats.turnsAdded += r.turnsAdded;
      stats.injectionsAdded += r.injAdded;
      upsertFile.run(file, st.mtimeMs, st.size, new Date().toISOString());
    } catch {
      stats.errors += 1;
    }
  }

  stats.durationMs = Date.now() - start;
  return stats;
}
