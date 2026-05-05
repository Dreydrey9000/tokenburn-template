import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import type { Client } from "@libsql/client";
import { parseJsonl } from "./parser";
import { classifyInjection } from "./attribute";
import { costUsd } from "./pricing";
import { getClient, projectSlugFromCwd } from "./db";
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

async function applyBatch(
  client: Client,
  batch: FileBatch,
  filePath: string,
  st: fs.Stats,
): Promise<{ turnsAdded: number; injAdded: number }> {
  if (batch.turns.length === 0 && batch.injections.length === 0) {
    // Still mark file as ingested
    await client.execute({
      sql: `INSERT INTO ingest_files (file_path, mtime_ms, size_bytes, ingested_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(file_path) DO UPDATE SET
              mtime_ms = excluded.mtime_ms,
              size_bytes = excluded.size_bytes,
              ingested_at = excluded.ingested_at`,
      args: [filePath, st.mtimeMs, st.size, new Date().toISOString()],
    });
    return { turnsAdded: 0, injAdded: 0 };
  }

  // Collect unique sessions from this batch (first occurrence of cwd per session wins)
  const sessions = new Map<string, { cwd: string | null; project_slug: string }>();

  type Statement = { sql: string; args: (string | number | null | bigint)[] };
  const statements: Statement[] = [];

  for (const turn of batch.turns) {
    const cost = costUsd(
      turn.model,
      turn.usage.input_tokens,
      turn.usage.output_tokens,
      turn.usage.cache_creation_input_tokens || 0,
      turn.usage.cache_read_input_tokens || 0,
    );
    statements.push({
      sql: `INSERT INTO turns (message_id, session_id, request_id, parent_uuid, ts, model, input_tokens, output_tokens, cache_create_tokens, cache_read_tokens, cost_usd, is_sidechain)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(message_id) DO NOTHING`,
      args: [
        turn.messageId, turn.sessionId, turn.requestId ?? null, turn.parentUuid ?? null,
        turn.ts, turn.model, turn.usage.input_tokens, turn.usage.output_tokens,
        turn.usage.cache_creation_input_tokens || 0, turn.usage.cache_read_input_tokens || 0,
        cost, turn.isSidechain ? 1 : 0,
      ],
    });
    if (!sessions.has(turn.sessionId)) {
      sessions.set(turn.sessionId, {
        cwd: turn.cwd ?? null,
        project_slug: projectSlugFromCwd(turn.cwd),
      });
    }
  }

  // Session recompute — runs AFTER turn inserts in the same batch, so stats are always accurate
  for (const [sid, { cwd, project_slug }] of sessions) {
    statements.push({
      sql: `INSERT INTO sessions (session_id, cwd, project_slug, started_at, ended_at, message_count, total_cost_usd, total_input_tokens, total_output_tokens, total_cache_create, total_cache_read)
            SELECT ?, ?, ?, MIN(ts), MAX(ts), COUNT(*),
              COALESCE(SUM(cost_usd),0), COALESCE(SUM(input_tokens),0),
              COALESCE(SUM(output_tokens),0), COALESCE(SUM(cache_create_tokens),0),
              COALESCE(SUM(cache_read_tokens),0)
            FROM turns WHERE session_id = ?
            ON CONFLICT(session_id) DO UPDATE SET
              cwd = COALESCE(sessions.cwd, excluded.cwd),
              project_slug = COALESCE(sessions.project_slug, excluded.project_slug),
              started_at = excluded.started_at,
              ended_at = excluded.ended_at,
              message_count = excluded.message_count,
              total_cost_usd = excluded.total_cost_usd,
              total_input_tokens = excluded.total_input_tokens,
              total_output_tokens = excluded.total_output_tokens,
              total_cache_create = excluded.total_cache_create,
              total_cache_read = excluded.total_cache_read`,
      args: [sid, cwd, project_slug, sid],
    });
  }

  for (const inj of batch.injections) {
    statements.push({
      sql: `INSERT INTO injections (session_id, ts, kind, name, bytes, est_tokens, tool_use_id, hook_event)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [inj.sessionId, inj.ts, inj.kind, inj.name, inj.bytes, inj.estTokens, inj.toolUseId ?? null, inj.hookEvent ?? null],
    });
  }

  // Mark file as ingested (always last)
  statements.push({
    sql: `INSERT INTO ingest_files (file_path, mtime_ms, size_bytes, ingested_at)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(file_path) DO UPDATE SET
            mtime_ms = excluded.mtime_ms,
            size_bytes = excluded.size_bytes,
            ingested_at = excluded.ingested_at`,
    args: [filePath, st.mtimeMs, st.size, new Date().toISOString()],
  });

  await client.batch(statements as Parameters<Client["batch"]>[0], "write");

  return { turnsAdded: batch.turns.length, injAdded: batch.injections.length };
}

export async function ingestAll(opts?: { root?: string; force?: boolean }): Promise<IngestStats> {
  const start = Date.now();
  const root = opts?.root ?? CLAUDE_PROJECTS;
  const client = getClient();
  const stats: IngestStats = {
    filesScanned: 0,
    filesNew: 0,
    turnsAdded: 0,
    injectionsAdded: 0,
    errors: 0,
    durationMs: 0,
  };

  for (const file of walkJsonl(root)) {
    stats.filesScanned += 1;
    let st: fs.Stats;
    try {
      st = fs.statSync(file);
    } catch {
      stats.errors += 1;
      continue;
    }

    if (!opts?.force) {
      const seen = await client.execute({
        sql: "SELECT mtime_ms, size_bytes FROM ingest_files WHERE file_path = ?",
        args: [file],
      });
      const row = seen.rows[0] as unknown as { mtime_ms: number; size_bytes: number } | undefined;
      if (row && Number(row.mtime_ms) === st.mtimeMs && Number(row.size_bytes) === st.size) continue;
    }

    stats.filesNew += 1;
    try {
      const batch = await readFileBatch(file);
      const r = await applyBatch(client, batch, file, st);
      stats.turnsAdded += r.turnsAdded;
      stats.injectionsAdded += r.injAdded;
    } catch (err) {
      console.error(`[ingest] error on ${file}:`, err);
      stats.errors += 1;
    }
  }

  stats.durationMs = Date.now() - start;
  return stats;
}
