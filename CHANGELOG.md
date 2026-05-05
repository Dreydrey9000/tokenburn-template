# Changelog

All notable changes to tokenburn.

Format: `[YYYY-MM-DD] vX.Y.Z` — Added / Changed / Fixed / Removed. Most recent first.

## [2026-05-05] v0.3.1 — Mobile polish + brand icon

### Added
- Favicon + Apple touch icon: 3-bar ember gradient mark (`public/icon.svg`).
  Why: browser tab and iOS home screen showed a blank white square — kills the demo.
- Open Graph image: auto-generated via Next.js ImageResponse at `/opengraph-image`.
  Why: sharing the URL in iMessage/Discord showed a blank grey card with no preview.
- Twitter card metadata (`summary_large_image`) across all pages.

### Fixed
- All tables wrapped in `overflow-x-auto` so columns scroll instead of clipping on phones.
  Why: 4–7 column tables were unreadable at 375px, breaking the "show friends" use case.
- Secondary table columns (timestamps, visual bars, cache detail) hidden on mobile (`hidden sm:table-cell`).
  Why: surfaces the critical data (label + cost) on small screens without horizontal scroll.
- Sources filter nav made scrollable on mobile.
  Why: kind filters wrapped and broke the page layout on small screens.

## [2026-05-05] v0.3.0 — Insights page

### Added
- `/insights` page: token cost breakdown by type (cache reads/creates, output, input) with % of spend.
  Why: raw token counts hide the fact that cache_creates cost 5× more per token than cache_reads.
- Model concentration table with $/turn and visual bars.
  Why: Opus vs Sonnet cost difference is 5–25× — need to see where spend concentrates.
- Algorithmic "fix opportunities" — rules fire on actual data:
  - Opus > 60% → switch non-critical sessions to Sonnet
  - (home) > 40% → run Claude from project directories, not home dir
  - Cache creates > 20% of cost → trim global CLAUDE.md and disable unused MCPs
  - Cache reads → noted as expected/good, with guidance to keep sessions long
  - Unknown injections > 40% → investigate via /sources
- Injection source analysis: groups injections by kind (skill_inject, hook, unknown, mcp_tool_list)
  with token counts and relative %s.
  Why: shows what's being automatically injected on top of what you type.
- `injectionKindBreakdown()` query added to queries.ts.
- "insights" added to nav. Version label bumped to v0.3.

## [2026-05-05] v0.2.0 — Cloud hosting (Turso + Vercel)

### Changed
- Swapped `better-sqlite3` (local-only, native module) for `@libsql/client` (Turso cloud SQLite).
  Why: same schema/SQL, but data lives in the cloud so the dashboard stays live when the Mac is off.
- All query functions and page Server Components converted from sync to async.
  Why: `@libsql/client` is async-only; Next.js App Router handles this natively.
- Session stats now recomputed from `turns` table per batch (not incrementally).
  Why: eliminates double-counting if ingest re-processes a file with new turns appended.

### Added
- `npm run setup:turso` — one-time setup script: creates DB, writes `.env.local`, installs launchd sync agent.
- `scripts/sync.sh` + `~/Library/LaunchAgents/com.tokenburn.sync.plist` — syncs every 5 minutes via macOS launchd.
- `npm run deploy` shortcut for `vercel --prod`.
- `.env.example` with documented env vars.
- `/api/ingest` converted to status endpoint (POST disabled — ingest runs locally only).

### Removed
- `better-sqlite3` and `@types/better-sqlite3` dependencies.
- `data/tokenburn.db` — DB is now cloud-hosted on Turso.

## [2026-05-04] v0.1.0

### Added
- Initial scaffold: Next.js 14 + TypeScript + Tailwind + better-sqlite3.
  Why: TS-first per project rules; SQLite keeps everything local with zero hosting.
- JSONL parser for `~/.claude/projects/**/*.jsonl` with defensive unknown-shape handling.
  Why: Anthropic could change the schema; we log unknowns instead of crashing.
- Cost-source classifier: tags every `attachment` record as `hook | skill_inject | mcp_tool_list | tool_result | system`.
  Why: this is the differentiator vs ccusage/codeburn — they only show totals.
- Pricing table for Opus 4.7 / 4.6, Sonnet 4.6 / 4.5, Haiku 4.5 with cache-create (1.25x) and cache-read (0.1x) multipliers.
  Why: cache writes are the silent budget killer — must be priced separately.
- Dashboard pages: `/` (totals + 7d burn chart + top projects), `/sessions` (drill-down list), `/sources` (skill/hook leaderboard).
  Why: three views match the three questions — when, where, and what.
- CLI ingest: `npm run ingest` re-scans logs and rebuilds the SQLite cache.
  Why: faster than UI ingestion for the first run on 1GB+ of logs.
