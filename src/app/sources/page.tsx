import { topSources } from "@/lib/queries";
import { fmtTokens } from "@/components/Stat";

export const dynamic = "force-dynamic";

const KINDS: Array<{ key: string | null; label: string }> = [
  { key: null, label: "all" },
  { key: "hook", label: "hooks" },
  { key: "skill_inject", label: "skills" },
  { key: "mcp_tool_list", label: "mcp tools" },
  { key: "tool_result", label: "tool results" },
  { key: "system", label: "system" },
];

export default async function SourcesPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const params = await searchParams;
  const active = params.kind ?? null;
  const rows = await topSources(active, 50);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-3">
        <h1 className="font-mono text-sm uppercase tracking-widest text-bone/60">cost sources · by est. tokens</h1>
        <nav className="flex gap-3 text-xs font-mono overflow-x-auto pb-1">
          {KINDS.map((k) => {
            const isActive = (k.key ?? "") === (active ?? "");
            return (
              <a
                key={k.label}
                href={k.key ? `/sources?kind=${k.key}` : "/sources"}
                className={`shrink-0 ${isActive ? "text-ember" : "text-bone/50 hover:text-bone"}`}
              >
                {k.label}
              </a>
            );
          })}
        </nav>
      </div>

      <div className="border hairline rounded-lg bg-coal overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-bone/40 text-xs uppercase tracking-wider">
                <th className="text-left px-4 py-2 font-mono">kind</th>
                <th className="text-left px-4 py-2 font-mono">name</th>
                <th className="text-right px-4 py-2 font-mono hidden sm:table-cell">occurrences</th>
                <th className="text-right px-4 py-2 font-mono hidden sm:table-cell">sessions</th>
                <th className="text-right px-4 py-2 font-mono">est tokens</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td className="px-4 py-4 text-bone/40 font-mono text-xs" colSpan={5}>
                    no sources tracked yet — run ingest
                  </td>
                </tr>
              ) : (
                rows.map((r, i) => (
                  <tr key={`${r.kind}-${r.name}-${i}`} className="hover:bg-ash">
                    <td className="px-4 py-2 font-mono text-bone/60">{r.kind}</td>
                    <td className="px-4 py-2 font-mono text-bone/90 truncate max-w-[200px] sm:max-w-[420px]">{r.name}</td>
                    <td className="px-4 py-2 num text-right text-bone/60 hidden sm:table-cell">{r.count.toLocaleString()}</td>
                    <td className="px-4 py-2 num text-right text-bone/60 hidden sm:table-cell">{r.sessions}</td>
                    <td className="px-4 py-2 num text-right text-spark">{fmtTokens(r.est_tokens)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      <p className="text-xs font-mono text-bone/40">
        est tokens = bytes / 4 (rough). hooks &amp; skills aren&apos;t separately billed — they fold into the next turn&apos;s cache_creation_input_tokens. this view ranks them by raw size so you can see what&apos;s bloating the cache.
      </p>
    </div>
  );
}
