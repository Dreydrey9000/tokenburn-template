import "./globals.css";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata = {
  title: "tokenburn",
  description: "See where your Claude Code tokens are going — and what to kill.",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icon.svg" }],
  },
  openGraph: {
    title: "tokenburn",
    description: "See where your Claude Code tokens are going — and what to kill.",
    url: "https://tokenburn.dreytools.com",
    siteName: "tokenburn",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "tokenburn",
    description: "See where your Claude Code tokens are going — and what to kill.",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="border-b hairline">
          <div className="mx-auto max-w-7xl px-6 py-4 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2">
              <span className="ember-bar w-2 h-6 rounded-sm" />
              <span className="font-mono text-lg tracking-tight">tokenburn</span>
              <span className="text-xs text-bone/40 font-mono">v0.3</span>
            </Link>
            <nav className="flex gap-6 text-sm font-mono text-bone/70">
              <Link href="/" className="hover:text-ember">overview</Link>
              <Link href="/sessions" className="hover:text-ember">sessions</Link>
              <Link href="/sources" className="hover:text-ember">sources</Link>
              <Link href="/insights" className="hover:text-ember">insights</Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-6 py-8">{children}</main>
        <footer className="mx-auto max-w-7xl px-6 py-10 text-xs font-mono text-bone/30">
          local-only · reads ~/.claude/projects · no telemetry
        </footer>
      </body>
    </html>
  );
}
