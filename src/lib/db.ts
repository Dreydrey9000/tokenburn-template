import { createClient, type Client } from "@libsql/client";
import os from "node:os";

let _client: Client | null = null;

export const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS sessions (
     session_id TEXT PRIMARY KEY,
     cwd TEXT,
     project_slug TEXT,
     started_at TEXT,
     ended_at TEXT,
     message_count INTEGER DEFAULT 0,
     total_cost_usd REAL DEFAULT 0,
     total_input_tokens INTEGER DEFAULT 0,
     total_output_tokens INTEGER DEFAULT 0,
     total_cache_create INTEGER DEFAULT 0,
     total_cache_read INTEGER DEFAULT 0
   )`,
  `CREATE TABLE IF NOT EXISTS turns (
     message_id TEXT PRIMARY KEY,
     session_id TEXT NOT NULL,
     request_id TEXT,
     parent_uuid TEXT,
     ts TEXT NOT NULL,
     model TEXT NOT NULL,
     input_tokens INTEGER DEFAULT 0,
     output_tokens INTEGER DEFAULT 0,
     cache_create_tokens INTEGER DEFAULT 0,
     cache_read_tokens INTEGER DEFAULT 0,
     cost_usd REAL DEFAULT 0,
     is_sidechain INTEGER DEFAULT 0
   )`,
  `CREATE TABLE IF NOT EXISTS injections (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     session_id TEXT NOT NULL,
     ts TEXT NOT NULL,
     kind TEXT NOT NULL,
     name TEXT NOT NULL,
     bytes INTEGER NOT NULL,
     est_tokens INTEGER NOT NULL,
     tool_use_id TEXT,
     hook_event TEXT
   )`,
  `CREATE TABLE IF NOT EXISTS ingest_files (
     file_path TEXT PRIMARY KEY,
     mtime_ms INTEGER NOT NULL,
     size_bytes INTEGER NOT NULL,
     ingested_at TEXT NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS idx_turns_session ON turns(session_id)`,
  `CREATE INDEX IF NOT EXISTS idx_turns_ts ON turns(ts)`,
  `CREATE INDEX IF NOT EXISTS idx_turns_model ON turns(model)`,
  `CREATE INDEX IF NOT EXISTS idx_inj_session ON injections(session_id)`,
  `CREATE INDEX IF NOT EXISTS idx_inj_kind_name ON injections(kind, name)`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_project ON sessions(project_slug)`,
];

export function getClient(): Client {
  if (_client) return _client;
  const url = process.env.TURSO_URL;
  if (!url) throw new Error("TURSO_URL is required — copy .env.example to .env.local and run npm run setup:turso");
  _client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  return _client;
}

export async function ensureSchema(): Promise<void> {
  const client = getClient();
  for (const sql of SCHEMA_STATEMENTS) {
    await client.execute(sql);
  }
}

export function projectSlugFromCwd(cwd: string | undefined): string {
  if (!cwd) return "(unknown)";
  const home = os.homedir();
  let p = cwd.startsWith(home) ? cwd.slice(home.length).replace(/^\//, "~/") : cwd;
  p = p.replace(/^~\/My Apps\//, "");
  p = p.replace(/^~\/Desktop\/My Apps\//, "");
  return p || "(home)";
}
