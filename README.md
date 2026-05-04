# tokenburn

**See exactly where your Claude Code tokens are going — and what to kill.**

A local-only dashboard that reads `~/.claude/projects/**/*.jsonl` (the session logs Claude Code writes to disk) and tells you:

- Total spend per day, per project, per session, per model
- Which **hooks** are silently dumping the most context every session
- Which **skills** got injected most often, and how big they were
- Which **subagent spawns** cost the most
- A **Kill List** — top 3 actions ranked by `$/mo saved`

No cloud. No login. No telemetry. Your logs stay on your machine.

## What makes this different

Tools like [ccusage](https://github.com/ryoppippi/ccusage) and [codeburn](https://github.com/getagentseal/codeburn) tell you _how much_ you spent. tokenburn tells you _what to kill_.

The trick: every Claude Code session writes a JSONL file with `attachment` records for every hook injection, skill injection, and tool result. tokenburn classifies each of those by **cost source** — so the dashboard can blame the specific hook, skill, or MCP tool list that's bloating your context.

## Quick start

```bash
git clone https://github.com/Dreydrey9000/tokenburn.git
cd tokenburn
npm install
npm run ingest   # reads ~/.claude/projects/, builds local SQLite
npm run dev      # opens http://localhost:7777
```

That's it. First ingest takes ~30s for 1GB of logs.

## Stack

- Next.js 14 App Router (pinned)
- better-sqlite3 (local file at `data/tokenburn.db`)
- Tailwind CSS (no UI framework — sharp, terminal-style)
- Recharts for the time-series

## How it classifies cost sources

Every `attachment` line in your session log is tagged as one of:

| Kind | Detection | Example |
|---|---|---|
| `hook` | `attachment.type === 'hook_success'` | `SessionStart:startup`, `UserPromptSubmit` |
| `skill_inject` | `slug` field present | matched skill injections from plugins |
| `mcp_tool_list` | huge `system` content with `<functions>` | the deferred-tools list |
| `tool_result` | `toolUseResult` | grep/read/bash output |
| `system` | other system messages | CLAUDE.md, MEMORY.md |

Tokens are estimated at `bytes / 4` for non-billed content (since hook injections aren't separately billed — they fold into the next assistant turn's `cache_creation_input_tokens`).

## Roadmap

- **v0.1** — Totals, per-project, per-model, per-session ✅
- **v0.2** — Hook + skill + MCP attribution
- **v0.3** — Kill List engine (recommendations with $/mo savings)
- **v0.4** — Live mode (watch `~/.claude/projects/` and update in real time)
- **v0.5** — Cross-tool: ingest Codex, Cursor, Gemini logs alongside Claude Code

## Why I built this

I have 1.1GB of Claude Code logs across 200+ projects. ccusage tells me I spent $X — useful. But it can't tell me _why_ a single session burned 5M tokens, or _which_ of my 400 skills is the silent killer. tokenburn does.

## License

MIT — fork it, ship it.
