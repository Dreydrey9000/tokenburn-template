import { getDb } from "@/lib/db";
import { fmtTokens, fmtUsd } from "@/components/Stat";

export const dynamic = "force-dynamic";

interface Turn {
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

interface InjRow {
  kind: string;
  name: string;
  count: number;
  total_bytes: number;
  est_tokens: number;
}

interface Header {
  session_id: string;
  project_slug: string;
  started_at: string;
  ended_at: string;
  message_count: number;
  total_cost_usd: number;
}

export default function SessionDetail({ params }: { params: { id: string } }) {
  const db = getDb();
  const head = db.prepare("SELECT * FROM sessions WHERE session_id = ?").get(params.id) as Header | undefined;
  const turns = db
    .prepare("SELECT * FROM turns WHERE session_id = ? ORDER BY ts ASC")
    .all(params.id) as Turn[];
  const injections = db
    .prepare(
      `SELECT kind, name, COUNT(*) AS count, SUM(bytes) AS total_bytes, SUM(est_tokens) AS est_tokens
       FROM injections WHERE session_id = ? GROUP BY kind, name ORDER BY est_tokens DESC LIMIT 30`,
    )
    .all(params.id) as InjRow[];

  if (!head) {
    return <div className="text-bone/60 font-mono">session not found</div>;
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-mono text-bone text-lg">{head.project_slug}</h1>
        <div className="text-xs font-mono text-bone/50 mt-1">
          {head.session_id} · {head.started_at.slice(0, 16).replace("T", " ")} → {head.ended_at.slice(0, 16).replace("T", " ")}
        </div>
        <div className="num text-3xl text-ember mt-3">{fmtUsd(head.total_cost_usd)}</div>
      </header>

      <section>
        <h2 className="font-mono text-sm uppercase tracking-widest text-bone/60 mb-3">cost-source breakdown</h2>
        <div className="border hairline rounded-lg bg-coal overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-bone/40 text-xs uppercase tracking-wider">
                <th className="text-left px-4 py-2 font-mono">kind</th>
                <th className="text-left px-4 py-2 font-mono">name</th>
                <th className="text-right px-4 py-2 font-mono">count</th>
                <th className="text-right px-4 py-2 font-mono">est tokens</th>
              </tr>
            </thead>
            <tbody>
              {injections.length === 0 ? (
                <tr>
                  <td className="px-4 py-3 text-bone/40 font-mono text-xs" colSpan={4}>
                    no attribution data — re-run ingest
                  </td>
                </tr>
              ) : (
                injections.map((r, i) => (
                  <tr key={`${r.kind}-${r.name}-${i}`} className="hover:bg-ash">
                    <td className="px-4 py-2 font-mono text-bone/60">{r.kind}</td>
                    <td className="px-4 py-2 font-mono text-bone/90 truncate max-w-[420px]">{r.name}</td>
                    <td className="px-4 py-2 num text-right text-bone/60">{r.count}</td>
                    <td className="px-4 py-2 num text-right text-spark">{fmtTokens(r.est_tokens)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="font-mono text-sm uppercase tracking-widest text-bone/60 mb-3">turns ({turns.length})</h2>
        <div className="border hairline rounded-lg bg-coal overflow-hidden max-h-[600px] overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-coal">
              <tr className="text-bone/40 text-xs uppercase tracking-wider">
                <th className="text-left px-4 py-2 font-mono">when</th>
                <th className="text-left px-4 py-2 font-mono">model</th>
                <th className="text-right px-4 py-2 font-mono">in</th>
                <th className="text-right px-4 py-2 font-mono">out</th>
                <th className="text-right px-4 py-2 font-mono">cache wr</th>
                <th className="text-right px-4 py-2 font-mono">cache rd</th>
                <th className="text-right px-4 py-2 font-mono">cost</th>
              </tr>
            </thead>
            <tbody>
              {turns.map((t) => (
                <tr key={t.message_id} className={`hover:bg-ash ${t.is_sidechain ? "text-bone/50" : ""}`}>
                  <td className="px-4 py-2 num text-xs text-bone/50">{t.ts.slice(11, 19)}</td>
                  <td className="px-4 py-2 font-mono text-bone/70 text-xs">
                    {t.model.replace("claude-", "")}
                    {t.is_sidechain ? <span className="text-spark ml-2 text-xs">↳sub</span> : null}
                  </td>
                  <td className="px-4 py-2 num text-right">{fmtTokens(t.input_tokens)}</td>
                  <td className="px-4 py-2 num text-right">{fmtTokens(t.output_tokens)}</td>
                  <td className="px-4 py-2 num text-right text-rust">{fmtTokens(t.cache_create_tokens)}</td>
                  <td className="px-4 py-2 num text-right text-moss">{fmtTokens(t.cache_read_tokens)}</td>
                  <td className="px-4 py-2 num text-right text-ember">{fmtUsd(t.cost_usd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
