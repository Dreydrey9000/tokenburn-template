import Link from "next/link";
import { topSessions } from "@/lib/queries";
import { fmtUsd } from "@/components/Stat";

export const dynamic = "force-dynamic";

export default async function SessionsPage() {
  const rows = await topSessions(50);
  return (
    <div className="space-y-6">
      <h1 className="font-mono text-sm uppercase tracking-widest text-bone/60">top 50 sessions · by burn</h1>
      <div className="border hairline rounded-lg bg-coal overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-bone/40 text-xs uppercase tracking-wider">
                <th className="text-left px-4 py-2 font-mono">session</th>
                <th className="text-left px-4 py-2 font-mono">project</th>
                <th className="text-left px-4 py-2 font-mono hidden sm:table-cell">when</th>
                <th className="text-right px-4 py-2 font-mono hidden sm:table-cell">turns</th>
                <th className="text-right px-4 py-2 font-mono">burn</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.session_id} className="hover:bg-ash">
                  <td className="px-4 py-2 font-mono text-bone/70 text-xs">
                    <Link href={`/sessions/${r.session_id}`} className="hover:text-ember">{r.session_id.slice(0, 8)}</Link>
                  </td>
                  <td className="px-4 py-2 font-mono text-bone/90 truncate max-w-[180px] sm:max-w-[260px]">{r.project_slug}</td>
                  <td className="px-4 py-2 num text-bone/50 text-xs hidden sm:table-cell">{r.started_at.slice(0, 16).replace("T", " ")}</td>
                  <td className="px-4 py-2 num text-right text-bone/70 hidden sm:table-cell">{r.message_count}</td>
                  <td className="px-4 py-2 num text-right text-ember">{fmtUsd(r.total_cost_usd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
