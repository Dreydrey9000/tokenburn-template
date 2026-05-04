# Changelog

All notable changes to tokenburn.

Format: `[YYYY-MM-DD] vX.Y.Z` — Added / Changed / Fixed / Removed. Most recent first.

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
