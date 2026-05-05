import { injectionKindBreakdown, modelBreakdown, topProjects, totalsAllTime } from "@/lib/queries";
import { fmtTokens, fmtUsd } from "@/components/Stat";

export const dynamic = "force-dynamic";

// Opus 4.7/4.6 rates (USD per 1M tokens) — represents ~96% of spend
const OPUS_IN = 15.0;
const OPUS_OUT = 75.0;
const OPUS_CC = 15.0 * 1.25; // cache create = 1.25× input
const OPUS_CR = 15.0 * 0.1;  // cache read  = 0.1×  input

function estCostByType(totals: {
  input: number; output: number; cache_create: number; cache_read: number;
}) {
  return {
    input:        (totals.input        / 1_000_000) * OPUS_IN,
    output:       (totals.output       / 1_000_000) * OPUS_OUT,
    cache_create: (totals.cache_create / 1_000_000) * OPUS_CC,
    cache_read:   (totals.cache_read   / 1_000_000) * OPUS_CR,
  };
}

function Bar({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="h-2 rounded-full bg-ash overflow-hidden w-full">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(pct, 0.5)}%` }} />
    </div>
  );
}

interface Fix {
  level: "critical" | "high" | "medium";
  title: string;
  detail: string;
  action: string;
}

function buildFixes(params: {
  totalCost: number;
  opusPct: number;
  homePct: number;
  cacheCreateCost: number;
  cacheReadCost: number;
  outputCost: number;
  injUnknownTokens: number;
  injTotalTokens: number;
}): Fix[] {
  const fixes: Fix[] = [];

  if (params.opusPct > 60) {
    const sonnetSavingsPct = Math.round((1 - 3 / 15) * params.opusPct);
    fixes.push({
      level: "critical",
      title: `${params.opusPct.toFixed(0)}% of spend on Opus`,
      detail: `Opus is 5× more expensive than Sonnet for input and 5× for output. Routine work (file edits, summaries, explanations) does not require Opus.`,
      action: `Set model to Sonnet for non-critical sessions. Potential savings: ~${sonnetSavingsPct}% of total spend.`,
    });
  }

  if (params.homePct > 40) {
    fixes.push({
      level: "critical",
      title: `${params.homePct.toFixed(0)}% of spend from home-directory sessions`,
      detail: `Sessions started without a project directory load your full ~/.claude/ context (global CLAUDE.md, all memory files) on every turn — creating more cache writes and longer prompts.`,
      action: `Always run \`claude\` from inside a project folder. Home-dir sessions also don't get project-level cost attribution, making it harder to see what's expensive.`,
    });
  }

  if (params.cacheCreateCost > params.totalCost * 0.2) {
    fixes.push({
      level: "high",
      title: `Cache writes = ${fmtUsd(params.cacheCreateCost)} (${((params.cacheCreateCost / params.totalCost) * 100).toFixed(0)}% of spend)`,
      detail: `Cache creates happen when Claude loads a large context for the first time in a session. Long CLAUDE.md files, large skills, and many MCP tool lists all trigger expensive cache writes.`,
      action: `Audit your global CLAUDE.md — trim to under 2K tokens. Disable MCP servers you don't use in every session. Each new session re-creates the cache.`,
    });
  }

  if (params.cacheReadCost > params.totalCost * 0.3) {
    fixes.push({
      level: "medium",
      title: `Cache reads = ${fmtUsd(params.cacheReadCost)} — but that's good`,
      detail: `High cache-read cost means Claude is successfully reusing context instead of re-reading raw files. You're already saving money on repeated context — this is working as intended.`,
      action: `No action needed. Keep sessions long (don't restart Claude mid-task) to maximize cache reuse within a session.`,
    });
  }

  if (params.injUnknownTokens > params.injTotalTokens * 0.4) {
    fixes.push({
      level: "medium",
      title: `${((params.injUnknownTokens / params.injTotalTokens) * 100).toFixed(0)}% of injections unclassified`,
      detail: `These are context injections tokenburn couldn't identify as a skill, hook, or MCP result. They may be large tool results, system prompts, or custom contexts from plugins.`,
      action: `Check your /sources page for the full injection list. Unclassified injections with high token counts are worth investigating — they may be redundant context being added repeatedly.`,
    });
  }

  return fixes;
}

const LEVEL_COLORS: Record<string, string> = {
  critical: "border-ember/40 bg-ember/5",
  high:     "border-yellow-500/30 bg-yellow-500/5",
  medium:   "border-bone/15 bg-coal",
};

const LEVEL_DOT: Record<string, string> = {
  critical: "bg-ember",
  high:     "bg-yellow-400",
  medium:   "bg-bone/40",
};

export default async function InsightsPage() {
  const [totals, models, projects, injKinds] = await Promise.all([
    totalsAllTime(),
    modelBreakdown(),
    topProjects(50),
    injectionKindBreakdown(),
  ]);

  const costByType = estCostByType(totals);
  const totalTypeCost = Object.values(costByType).reduce((a, b) => a + b, 0);

  // Model concentration
  const opusCost = models.filter(m => m.model.includes("opus")).reduce((s, m) => s + m.cost_usd, 0);
  const opusPct = totals.cost_usd > 0 ? (opusCost / totals.cost_usd) * 100 : 0;

  // Project concentration
  const homeRow = projects.find(p => p.project_slug === "(home)");
  const homeCost = homeRow?.cost_usd ?? 0;
  const homePct = totals.cost_usd > 0 ? (homeCost / totals.cost_usd) * 100 : 0;

  // Injection breakdown
  const injTotal = injKinds.reduce((s, k) => s + k.est_tokens, 0);
  const injUnknown = injKinds.find(k => k.kind === "unknown")?.est_tokens ?? 0;

  const fixes = buildFixes({
    totalCost: totals.cost_usd,
    opusPct,
    homePct,
    cacheCreateCost: costByType.cache_create,
    cacheReadCost: costByType.cache_read,
    outputCost: costByType.output,
    injUnknownTokens: injUnknown,
    injTotalTokens: injTotal,
  });

  const tokenRows = [
    { label: "cache reads",   tokens: totals.cache_read,   cost: costByType.cache_read,   color: "bg-moss" },
    { label: "cache creates", tokens: totals.cache_create, cost: costByType.cache_create, color: "bg-ember" },
    { label: "output",        tokens: totals.output,        cost: costByType.output,        color: "bg-spark" },
    { label: "input",         tokens: totals.input,         cost: costByType.input,         color: "bg-bone/40" },
  ].sort((a, b) => b.cost - a.cost);

  const totalTokens = totals.input + totals.output + totals.cache_create + totals.cache_read;

  return (
    <div className="space-y-10">
      {/* Token cost breakdown */}
      <section>
        <h2 className="font-mono text-sm uppercase tracking-widest text-bone/60 mb-3">where the money went · by token type</h2>
        <div className="border hairline rounded-lg bg-coal overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-bone/40 text-xs uppercase tracking-wider">
                  <th className="text-left px-4 py-2 font-mono">type</th>
                  <th className="text-right px-4 py-2 font-mono hidden sm:table-cell">tokens</th>
                  <th className="text-right px-4 py-2 font-mono hidden sm:table-cell">% of tokens</th>
                  <th className="px-4 py-2 w-40 hidden sm:table-cell" />
                  <th className="text-right px-4 py-2 font-mono">est. cost</th>
                  <th className="text-right px-4 py-2 font-mono">% of cost</th>
                </tr>
              </thead>
              <tbody>
                {tokenRows.map(r => {
                  const tokenPct = (r.tokens / Math.max(totalTokens, 1)) * 100;
                  const costPct  = (r.cost   / Math.max(totalTypeCost, 0.01)) * 100;
                  return (
                    <tr key={r.label} className="hover:bg-ash">
                      <td className="px-4 py-3 font-mono text-bone/90">{r.label}</td>
                      <td className="px-4 py-3 num text-right text-bone/70 hidden sm:table-cell">{fmtTokens(r.tokens)}</td>
                      <td className="px-4 py-3 num text-right text-bone/50 hidden sm:table-cell">{tokenPct.toFixed(1)}%</td>
                      <td className="px-4 py-3 hidden sm:table-cell"><Bar pct={costPct} color={r.color} /></td>
                      <td className="px-4 py-3 num text-right text-ember">{fmtUsd(r.cost)}</td>
                      <td className="px-4 py-3 num text-right text-bone/50">{costPct.toFixed(1)}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2 border-t hairline text-xs font-mono text-bone/30">
            costs estimated using Opus 4.7 rates ($15/$75/$18.75/$1.50 per MTok) · actual spend may differ for Sonnet/Haiku turns
          </div>
        </div>
      </section>

      {/* Model concentration */}
      <section>
        <h2 className="font-mono text-sm uppercase tracking-widest text-bone/60 mb-3">model spend · concentration</h2>
        <div className="border hairline rounded-lg bg-coal overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-bone/40 text-xs uppercase tracking-wider">
                  <th className="text-left px-4 py-2 font-mono">model</th>
                  <th className="text-right px-4 py-2 font-mono">spend</th>
                  <th className="text-right px-4 py-2 font-mono">% of total</th>
                  <th className="px-4 py-2 w-48 hidden sm:table-cell" />
                  <th className="text-right px-4 py-2 font-mono hidden sm:table-cell">turns</th>
                  <th className="text-right px-4 py-2 font-mono hidden sm:table-cell">$/turn</th>
                </tr>
              </thead>
              <tbody>
                {models.filter(m => m.cost_usd > 0).map(m => {
                  const pct = (m.cost_usd / Math.max(totals.cost_usd, 0.01)) * 100;
                  const perTurn = m.turns > 0 ? m.cost_usd / m.turns : 0;
                  const isOpus = m.model.includes("opus");
                  return (
                    <tr key={m.model} className="hover:bg-ash">
                      <td className="px-4 py-3 font-mono text-bone/90">{m.model}</td>
                      <td className="px-4 py-3 num text-right text-ember">{fmtUsd(m.cost_usd)}</td>
                      <td className="px-4 py-3 num text-right text-bone/50">{pct.toFixed(1)}%</td>
                      <td className="px-4 py-3 hidden sm:table-cell"><Bar pct={pct} color={isOpus ? "bg-ember" : "bg-moss"} /></td>
                      <td className="px-4 py-3 num text-right text-bone/60 hidden sm:table-cell">{m.turns.toLocaleString()}</td>
                      <td className="px-4 py-3 num text-right text-bone/50 hidden sm:table-cell">${perTurn.toFixed(3)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Fix opportunities */}
      {fixes.length > 0 && (
        <section>
          <h2 className="font-mono text-sm uppercase tracking-widest text-bone/60 mb-3">fix opportunities · {fixes.length} found</h2>
          <div className="space-y-3">
            {fixes.map((f, i) => (
              <div key={i} className={`border rounded-lg p-5 ${LEVEL_COLORS[f.level]}`}>
                <div className="flex items-start gap-3">
                  <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${LEVEL_DOT[f.level]}`} />
                  <div className="space-y-1.5 min-w-0">
                    <div className="font-mono text-sm text-bone">{f.title}</div>
                    <div className="text-sm text-bone/60 leading-relaxed">{f.detail}</div>
                    <div className="text-xs font-mono text-bone/80 bg-ink/40 rounded px-3 py-1.5 inline-block mt-1">
                      → {f.action}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Injection analysis */}
      {injKinds.length > 0 && (
        <section>
          <h2 className="font-mono text-sm uppercase tracking-widest text-bone/60 mb-3">injected context · by source type</h2>
          <p className="text-sm text-bone/50 mb-3 font-mono">
            these tokens are injected INTO your prompts by skills, hooks, and MCP servers — on top of what you type
          </p>
          <div className="border hairline rounded-lg bg-coal overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-bone/40 text-xs uppercase tracking-wider">
                    <th className="text-left px-4 py-2 font-mono">source</th>
                    <th className="text-right px-4 py-2 font-mono hidden sm:table-cell">injections</th>
                    <th className="text-right px-4 py-2 font-mono">est. tokens</th>
                    <th className="text-right px-4 py-2 font-mono">% of injected</th>
                    <th className="px-4 py-2 w-40 hidden sm:table-cell" />
                  </tr>
                </thead>
                <tbody>
                  {injKinds.map(k => {
                    const pct = injTotal > 0 ? (k.est_tokens / injTotal) * 100 : 0;
                    const colors: Record<string, string> = {
                      skill_inject: "bg-spark",
                      hook: "bg-moss",
                      mcp_tool_list: "bg-blue-400",
                      tool_result: "bg-purple-400",
                      system: "bg-bone/40",
                      unknown: "bg-bone/20",
                    };
                    return (
                      <tr key={k.kind} className="hover:bg-ash">
                        <td className="px-4 py-3 font-mono text-bone/90">{k.kind}</td>
                        <td className="px-4 py-3 num text-right text-bone/60 hidden sm:table-cell">{k.count.toLocaleString()}</td>
                        <td className="px-4 py-3 num text-right text-bone/70">{fmtTokens(k.est_tokens)}</td>
                        <td className="px-4 py-3 num text-right text-bone/50">{pct.toFixed(1)}%</td>
                        <td className="px-4 py-3 hidden sm:table-cell"><Bar pct={pct} color={colors[k.kind] ?? "bg-bone/30"} /></td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td className="px-4 py-2 font-mono text-bone/40 text-xs" colSpan={5}>
                      injected tokens become input tokens on each turn they appear · see /sources for name-level drill-down
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
