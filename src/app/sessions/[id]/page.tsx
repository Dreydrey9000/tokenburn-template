import { getSessionDetail } from "@/lib/queries";
import { fmtTokens, fmtUsd } from "@/components/Stat";

export const dynamic = "force-dynamic";

export default async function SessionDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { head, turns, injections } = await getSessionDetail(id);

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
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-bone/40 text-xs uppercase tracking-wider">
                  <th className="text-left px-4 py-2 font-mono">kind</th>
                  <th className="text-left px-4 py-2 font-mono">name</th>
                  <th className="text-right px-4 py-2 font-mono hidden sm:table-cell">count</th>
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
                      <td className="px-4 py-2 font-mono text-bone/90 truncate max-w-[180px] sm:max-w-[420px]">{r.name}</td>
                      <td className="px-4 py-2 num text-right text-bone/60 hidden sm:table-cell">{r.count}</td>
                      <td className="px-4 py-2 num text-right text-spark">{fmtTokens(r.est_tokens)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section>
        <h2 className="font-mono text-sm uppercase tracking-widest text-bone/60 mb-3">turns ({turns.length})</h2>
        <div className="border hairline rounded-lg bg-coal overflow-hidden max-h-[600px] overflow-y-auto">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-coal">
                <tr className="text-bone/40 text-xs uppercase tracking-wider">
                  <th className="text-left px-4 py-2 font-mono hidden sm:table-cell">when</th>
                  <th className="text-left px-4 py-2 font-mono">model</th>
                  <th className="text-right px-4 py-2 font-mono hidden sm:table-cell">in</th>
                  <th className="text-right px-4 py-2 font-mono">out</th>
                  <th className="text-right px-4 py-2 font-mono hidden sm:table-cell">cache wr</th>
                  <th className="text-right px-4 py-2 font-mono hidden sm:table-cell">cache rd</th>
                  <th className="text-right px-4 py-2 font-mono">cost</th>
                </tr>
              </thead>
              <tbody>
                {turns.map((t) => (
                  <tr key={t.message_id} className={`hover:bg-ash ${t.is_sidechain ? "text-bone/50" : ""}`}>
                    <td className="px-4 py-2 num text-xs text-bone/50 hidden sm:table-cell">{t.ts.slice(11, 19)}</td>
                    <td className="px-4 py-2 font-mono text-bone/70 text-xs">
                      {t.model.replace("claude-", "")}
                      {t.is_sidechain ? <span className="text-spark ml-2 text-xs">↳sub</span> : null}
                    </td>
                    <td className="px-4 py-2 num text-right hidden sm:table-cell">{fmtTokens(t.input_tokens)}</td>
                    <td className="px-4 py-2 num text-right">{fmtTokens(t.output_tokens)}</td>
                    <td className="px-4 py-2 num text-right text-rust hidden sm:table-cell">{fmtTokens(t.cache_create_tokens)}</td>
                    <td className="px-4 py-2 num text-right text-moss hidden sm:table-cell">{fmtTokens(t.cache_read_tokens)}</td>
                    <td className="px-4 py-2 num text-right text-ember">{fmtUsd(t.cost_usd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
