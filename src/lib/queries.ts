import { getClient } from "./db";

export interface DailyBurn {
  day: string;
  cost_usd: number;
  input_tokens: number;
  output_tokens: number;
  cache_create: number;
  cache_read: number;
  turns: number;
}

export interface ProjectRollup {
  project_slug: string;
  cost_usd: number;
  sessions: number;
  turns: number;
  last_seen: string;
}

export interface ModelRollup {
  model: string;
  cost_usd: number;
  turns: number;
  input_tokens: number;
  output_tokens: number;
  cache_create: number;
  cache_read: number;
}

export interface SessionRow {
  session_id: string;
  project_slug: string;
  started_at: string;
  ended_at: string;
  message_count: number;
  total_cost_usd: number;
}

export interface SessionHeader extends SessionRow {
  cwd: string | null;
}

export interface TurnRow {
  message_id: string;
  ts: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cache_create_tokens: number;
  cache_read_tokens: number;
  cost_usd: number;
  is_sidechain: number;
}

export interface InjRow {
  kind: string;
  name: string;
  count: number;
  total_bytes: number;
  est_tokens: number;
}

export interface SourceRow {
  kind: string;
  name: string;
  count: number;
  total_bytes: number;
  est_tokens: number;
  sessions: number;
}

export async function totalsAllTime(): Promise<{
  cost_usd: number;
  turns: number;
  sessions: number;
  input: number;
  output: number;
  cache_create: number;
  cache_read: number;
}> {
  const client = getClient();
  const [turnsRes, sessRes] = await Promise.all([
    client.execute(
      `SELECT
         COALESCE(SUM(cost_usd),0) AS cost_usd,
         COUNT(*) AS turns,
         COALESCE(SUM(input_tokens),0) AS input,
         COALESCE(SUM(output_tokens),0) AS output,
         COALESCE(SUM(cache_create_tokens),0) AS cache_create,
         COALESCE(SUM(cache_read_tokens),0) AS cache_read
       FROM turns`,
    ),
    client.execute("SELECT COUNT(*) AS n FROM sessions"),
  ]);
  const r = turnsRes.rows[0] as unknown as { cost_usd: number; turns: number; input: number; output: number; cache_create: number; cache_read: number };
  const sc = sessRes.rows[0] as unknown as { n: number };
  return {
    cost_usd: Number(r?.cost_usd) || 0,
    turns: Number(r?.turns) || 0,
    sessions: Number(sc?.n) || 0,
    input: Number(r?.input) || 0,
    output: Number(r?.output) || 0,
    cache_create: Number(r?.cache_create) || 0,
    cache_read: Number(r?.cache_read) || 0,
  };
}

export async function dailyBurn(days = 30): Promise<DailyBurn[]> {
  const client = getClient();
  const result = await client.execute({
    sql: `SELECT
           substr(ts, 1, 10) AS day,
           SUM(cost_usd) AS cost_usd,
           SUM(input_tokens) AS input_tokens,
           SUM(output_tokens) AS output_tokens,
           SUM(cache_create_tokens) AS cache_create,
           SUM(cache_read_tokens) AS cache_read,
           COUNT(*) AS turns
         FROM turns
         WHERE ts >= date('now', ?)
         GROUP BY day
         ORDER BY day ASC`,
    args: [`-${days} days`],
  });
  return result.rows as unknown as DailyBurn[];
}

export async function topProjects(limit = 20): Promise<ProjectRollup[]> {
  const client = getClient();
  const result = await client.execute({
    sql: `SELECT
           project_slug,
           SUM(total_cost_usd) AS cost_usd,
           COUNT(*) AS sessions,
           SUM(message_count) AS turns,
           MAX(ended_at) AS last_seen
         FROM sessions
         GROUP BY project_slug
         ORDER BY cost_usd DESC
         LIMIT ?`,
    args: [limit],
  });
  return result.rows as unknown as ProjectRollup[];
}

export async function modelBreakdown(): Promise<ModelRollup[]> {
  const client = getClient();
  const result = await client.execute(
    `SELECT
       model,
       SUM(cost_usd) AS cost_usd,
       COUNT(*) AS turns,
       SUM(input_tokens) AS input_tokens,
       SUM(output_tokens) AS output_tokens,
       SUM(cache_create_tokens) AS cache_create,
       SUM(cache_read_tokens) AS cache_read
     FROM turns
     GROUP BY model
     ORDER BY cost_usd DESC`,
  );
  return result.rows as unknown as ModelRollup[];
}

export async function topSessions(limit = 25): Promise<SessionRow[]> {
  const client = getClient();
  const result = await client.execute({
    sql: `SELECT session_id, project_slug, started_at, ended_at, message_count, total_cost_usd
          FROM sessions
          ORDER BY total_cost_usd DESC
          LIMIT ?`,
    args: [limit],
  });
  return result.rows as unknown as SessionRow[];
}

export async function topSources(kind: string | null, limit = 30): Promise<SourceRow[]> {
  const client = getClient();
  const where = kind ? "WHERE kind = ?" : "";
  const args: (string | number)[] = kind ? [kind, limit] : [limit];
  const result = await client.execute({
    sql: `SELECT
           kind,
           name,
           COUNT(*) AS count,
           SUM(bytes) AS total_bytes,
           SUM(est_tokens) AS est_tokens,
           COUNT(DISTINCT session_id) AS sessions
         FROM injections
         ${where}
         GROUP BY kind, name
         ORDER BY est_tokens DESC
         LIMIT ?`,
    args,
  });
  return result.rows as unknown as SourceRow[];
}

export interface InjectionKind {
  kind: string;
  count: number;
  est_tokens: number;
}

export async function injectionKindBreakdown(): Promise<InjectionKind[]> {
  const client = getClient();
  const result = await client.execute(
    `SELECT kind, COUNT(*) AS count, COALESCE(SUM(est_tokens), 0) AS est_tokens
     FROM injections
     GROUP BY kind
     ORDER BY est_tokens DESC`,
  );
  return result.rows as unknown as InjectionKind[];
}

export async function ingestStatus(): Promise<{ files: number; last_ingest: string | null }> {
  const client = getClient();
  const result = await client.execute(
    "SELECT COUNT(*) AS n, MAX(ingested_at) AS last FROM ingest_files",
  );
  const r = result.rows[0] as unknown as { n: number; last: string | null };
  return { files: Number(r?.n) || 0, last_ingest: r?.last ?? null };
}

export async function getSessionDetail(id: string): Promise<{
  head: SessionHeader | null;
  turns: TurnRow[];
  injections: InjRow[];
}> {
  const client = getClient();
  const [headRes, turnsRes, injRes] = await Promise.all([
    client.execute({ sql: "SELECT * FROM sessions WHERE session_id = ?", args: [id] }),
    client.execute({ sql: "SELECT * FROM turns WHERE session_id = ? ORDER BY ts ASC", args: [id] }),
    client.execute({
      sql: `SELECT kind, name, COUNT(*) AS count, SUM(bytes) AS total_bytes, SUM(est_tokens) AS est_tokens
            FROM injections WHERE session_id = ? GROUP BY kind, name ORDER BY est_tokens DESC LIMIT 30`,
      args: [id],
    }),
  ]);
  return {
    head: (headRes.rows[0] as unknown as SessionHeader) ?? null,
    turns: turnsRes.rows as unknown as TurnRow[],
    injections: injRes.rows as unknown as InjRow[],
  };
}
