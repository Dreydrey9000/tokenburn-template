import type { ReactNode } from "react";

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <div className="border hairline rounded-lg p-5 bg-coal">
      <div className="text-xs uppercase tracking-widest text-bone/40 font-mono">{label}</div>
      <div className="num text-3xl mt-2 text-bone">{value}</div>
      {sub ? <div className="text-xs font-mono text-bone/50 mt-1">{sub}</div> : null}
    </div>
  );
}

export function fmtUsd(n: number): string {
  if (n >= 1000) return `$${n.toFixed(0)}`;
  if (n >= 10) return `$${n.toFixed(2)}`;
  return `$${n.toFixed(3)}`;
}

export function fmtTokens(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}
