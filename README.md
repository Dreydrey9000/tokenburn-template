# tokenburn

**See exactly where your Claude Code tokens are going — and what to kill.**

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FDreydrey9000%2Ftokenburn-template&env=TURSO_URL,TURSO_AUTH_TOKEN&envDescription=Run%20npm%20run%20setup%3Aturso%20locally%20first%20to%20get%20these&project-name=tokenburn&repository-name=tokenburn)

A dashboard that reads `~/.claude/projects/**/*.jsonl` (the session logs Claude Code writes to disk), syncs them to a cloud database, and tells you:

- Total spend per day, per project, per session, per model
- Which **hooks** are silently injecting the most context every session
- Which **skills** got loaded most often and how big they were
- **Insights page** — algorithmic fix opportunities ranked by estimated savings

Data lives in [Turso](https://turso.tech) cloud SQLite. Dashboard runs on Vercel. Your Mac syncs every 5 minutes via a launchd agent — the dashboard stays live even when your Mac is off.

No telemetry. Logs are processed locally; only token counts and costs go to the DB.

## What makes this different

Tools like [ccusage](https://github.com/ryoppippi/ccusage) and [codeburn](https://github.com/getagentseal/codeburn) tell you _how much_ you spent. tokenburn tells you _what to kill_.

Every Claude Code session writes a JSONL file with `attachment` records for every hook injection, skill injection, and tool result. tokenburn classifies each of those by **cost source** — so the dashboard can blame the specific hook, skill, or MCP tool list bloating your context.

## Setup (15 minutes, one-time)

**Prerequisites:** Node.js 20+, a free [Turso account](https://turso.tech), a [Vercel account](https://vercel.com).

### 1. Fork and clone

Click **Deploy with Vercel** above — it forks the repo to your GitHub and creates the Vercel project in one shot.

Or manually:
```bash
git clone https://github.com/Dreydrey9000/tokenburn-template.git tokenburn
cd tokenburn
npm install
```

### 2. Install Turso CLI and create your database

```bash
curl -sSfL https://get.turso.tech/install.sh | bash
~/.turso/turso auth login        # opens browser
npm run setup:turso              # creates DB, writes .env.local, installs launchd sync agent
```

`setup:turso` does everything in one shot:
- Creates a Turso database named `tokenburn`
- Writes `TURSO_URL` and `TURSO_AUTH_TOKEN` to `.env.local`
- Installs a macOS launchd agent that syncs your logs every 5 minutes

### 3. Seed the database

```bash
npm run ingest    # reads ~/.claude/projects/ → Turso
                  # first run on 1GB of logs takes ~5 minutes
```

### 4. Add env vars to Vercel and deploy

```bash
npm i -g vercel
vercel link
vercel env add TURSO_URL          # paste value from .env.local
vercel env add TURSO_AUTH_TOKEN   # paste value from .env.local
vercel --prod
```

### 5. (Optional) Custom domain

```bash
vercel domains add tokenburn.yourdomain.com
```
Then add an A record pointing to `76.76.21.21` in your DNS provider.

## How it works

```
Mac (running Claude Code)
  └── writes ~/.claude/projects/**/*.jsonl
        └── launchd agent (every 5 min)
              └── npm run ingest → Turso cloud DB
                    └── Vercel dashboard reads Turso
                          └── tokenburn.yourdomain.com (always live)
```

## Pages

| Page | What it shows |
|---|---|
| `/` | Overview — 30d burn chart, top projects, model breakdown |
| `/sessions` | All sessions ranked by cost, drill into any session |
| `/sources` | Skill / hook / MCP leaderboard |
| `/insights` | Token cost by type, model concentration, fix opportunities |

## How it classifies cost sources

Every `attachment` line in your session log is tagged as one of:

| Kind | Detection | Example |
|---|---|---|
| `hook` | `attachment.type === 'hook_success'` | `SessionStart`, `UserPromptSubmit` |
| `skill_inject` | `slug` field present | matched skill injections |
| `mcp_tool_list` | `<functions>` block in system content | deferred-tools list |
| `tool_result` | `toolUseResult` | grep/read/bash output |
| `system` | other system messages | CLAUDE.md, MEMORY.md |

Tokens estimated at `bytes / 4` for injection content (hook injections fold into the next turn's `cache_creation_input_tokens`).

## Stack

- Next.js 14 App Router + TypeScript strict
- [@libsql/client](https://github.com/tursodatabase/libsql-client-ts) → Turso cloud SQLite
- Tailwind CSS — terminal-style dark theme, no UI framework
- Recharts for time-series
- Vercel for hosting, macOS launchd for local sync

## Roadmap

- **v0.1** — Totals, per-project, per-model, per-session ✅
- **v0.2** — Cloud hosting (Turso + Vercel), launchd sync agent ✅
- **v0.3** — Insights page (token cost breakdown, fix opportunities) ✅
- **v0.4** — Live mode (watch `~/.claude/projects/` and stream updates)
- **v0.5** — Cross-tool: Codex, Cursor, Gemini log ingestion

## Why I built this

I had 1.1GB of Claude Code logs across 200+ projects. ccusage told me I spent $X — useful. But it couldn't tell me _why_ a single session burned 5M tokens, or _which_ of my 400 skills was the silent killer. tokenburn does.

## License

MIT — fork it, ship it, make it yours.
