import { dailyBurn, ingestStatus, modelBreakdown, topProjects, totalsAllTime } from "@/lib/queries";
import { Stat, fmtTokens, fmtUsd } from "@/components/Stat";
import { BurnChart } from "@/components/BurnChart";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [totals, burn, projects, models, ingest] = await Promise.all([
    totalsAllTime(),
    dailyBurn(30),
    topProjects(10),
    modelBreakdown(),
    ingestStatus(),
  ]);

  if (totals.turns === 0) {
    return <EmptyState />;
  }

  const cacheRatio = totals.cache_read / Math.max(1, totals.cache_create + totals.cache_read);

  return (
    <div className="space-y-10">
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="all-time burn" value={fmtUsd(totals.cost_usd)} sub={`${totals.turns.toLocaleString()} turns`} />
        <Stat label="sessions" value={totals.sessions.toLocaleString()} />
        <Stat label="output tokens" value={fmtTokens(totals.output)} />
        <Stat label="cache hit rate" value={`${(cacheRatio * 100).toFixed(0)}%`} sub={`${fmtTokens(totals.cache_read)} read / ${fmtTokens(totals.cache_create)} write`} />
      </section>

      <section>
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="font-mono text-sm uppercase tracking-widest text-bone/60">last 30 days · daily burn</h2>
          <span className="text-xs font-mono text-bone/40">{ingest.files} files indexed{ingest.last_ingest ? ` · last ${ingest.last_ingest.slice(0, 16).replace("T", " ")}` : ""}</span>
        </div>
        <div className="border hairline rounded-lg bg-coal p-4">
          <BurnChart data={burn} />
        </div>
      </section>

      <section className="grid lg:grid-cols-2 gap-8">
        <div>
          <h2 className="font-mono text-sm uppercase tracking-widest text-bone/60 mb-3">top projects · by burn</h2>
          <div className="border hairline rounded-lg bg-coal overflow-hidden">
            <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-bone/40 text-xs uppercase tracking-wider">
                  <th className="text-left px-4 py-2 font-mono">project</th>
                  <th className="text-right px-4 py-2 font-mono">burn</th>
                  <th className="text-right px-4 py-2 font-mono">sessions</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((p) => (
                  <tr key={p.project_slug} className="hover:bg-ash">
                    <td className="px-4 py-2 font-mono text-bone/90 truncate max-w-[280px]">{p.project_slug}</td>
                    <td className="px-4 py-2 num text-right text-ember">{fmtUsd(p.cost_usd)}</td>
                    <td className="px-4 py-2 num text-right text-bone/60">{p.sessions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        </div>

        <div>
          <h2 className="font-mono text-sm uppercase tracking-widest text-bone/60 mb-3">by model</h2>
          <div className="border hairline rounded-lg bg-coal overflow-hidden">
            <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-bone/40 text-xs uppercase tracking-wider">
                  <th className="text-left px-4 py-2 font-mono">model</th>
                  <th className="text-right px-4 py-2 font-mono">burn</th>
                  <th className="text-right px-4 py-2 font-mono hidden sm:table-cell">turns</th>
                  <th className="text-right px-4 py-2 font-mono hidden sm:table-cell">cache rd</th>
                </tr>
              </thead>
              <tbody>
                {models.map((m) => {
                  const totalIn = m.input_tokens + m.cache_create + m.cache_read;
                  const cacheR = m.cache_read / Math.max(1, totalIn);
                  return (
                    <tr key={m.model} className="hover:bg-ash">
                      <td className="px-4 py-2 font-mono text-bone/90 truncate max-w-[280px]">{m.model}</td>
                      <td className="px-4 py-2 num text-right text-ember">{fmtUsd(m.cost_usd)}</td>
                      <td className="px-4 py-2 num text-right text-bone/60 hidden sm:table-cell">{m.turns.toLocaleString()}</td>
                      <td className="px-4 py-2 num text-right text-moss hidden sm:table-cell">{(cacheR * 100).toFixed(0)}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="border hairline rounded-lg bg-coal p-10 text-center">
      <h1 className="font-mono text-lg text-bone mb-2">no data yet</h1>
      <p className="text-bone/60 text-sm mb-6">tokenburn hasn&apos;t synced your Claude Code logs yet.</p>
      <pre className="inline-block text-left bg-ink border hairline rounded p-4 font-mono text-sm text-spark">
{`npm run ingest`}
      </pre>
      <p className="text-bone/40 text-xs mt-6 font-mono">reads ~/.claude/projects/**/*.jsonl · syncs to Turso cloud DB</p>
    </div>
  );
}
