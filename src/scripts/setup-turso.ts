/**
 * One-time setup: creates the Turso database, writes .env.local with credentials,
 * and creates the launchd sync agent.
 *
 * Prerequisites: ~/.turso/turso auth login
 * Run: npm run setup:turso
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const TURSO_BIN = path.join(os.homedir(), ".turso", "turso");
const DB_NAME = "tokenburn";
const PROJECT_ROOT = path.resolve(__dirname, "../..");
const ENV_LOCAL = path.join(PROJECT_ROOT, ".env.local");
const SCRIPTS_DIR = path.join(PROJECT_ROOT, "scripts");
const PLIST_LABEL = "com.tokenburn.sync";
const PLIST_PATH = path.join(os.homedir(), "Library", "LaunchAgents", `${PLIST_LABEL}.plist`);

function turso(...args: string[]): string {
  return execFileSync(TURSO_BIN, args, { encoding: "utf8" }).trim();
}

function ok(label: string): void {
  console.log(`  ✓ ${label}`);
}

function fail(label: string): never {
  console.error(`  ✗ ${label}`);
  process.exit(1);
}

console.log("\ntokenburn setup\n");

// 1. Verify auth
if (!fs.existsSync(TURSO_BIN)) fail("turso CLI not found at ~/.turso/turso — install from turso.tech");
let whoami: string;
try {
  whoami = turso("auth", "whoami");
  ok(`logged in as ${whoami}`);
} catch {
  fail("not logged in — run: ~/.turso/turso auth login");
}

// 2. Create or use existing database
let dbCreated = false;
try {
  turso("db", "create", DB_NAME);
  dbCreated = true;
} catch {
  // already exists
}
ok(`database '${DB_NAME}' ${dbCreated ? "created" : "already exists"}`);

// 3. Get credentials
const url = turso("db", "show", DB_NAME, "--url");
const token = turso("db", "tokens", "create", DB_NAME);
if (!url) fail("could not get database URL");
ok(`database URL: ${url}`);
ok("auth token generated");

// 4. Write .env.local
fs.writeFileSync(ENV_LOCAL, `TURSO_URL=${url}\nTURSO_AUTH_TOKEN=${token}\n`);
ok(".env.local written");

// 5. Write sync.sh wrapper (sources .env.local, runs ingest)
fs.mkdirSync(SCRIPTS_DIR, { recursive: true });
const syncSh = path.join(SCRIPTS_DIR, "sync.sh");
fs.writeFileSync(
  syncSh,
  `#!/bin/bash
# launchd runs with a minimal PATH that excludes /opt/homebrew/bin and /usr/local/bin,
# so npx can't find node. Set PATH explicitly to cover Apple Silicon + Intel Macs.
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
set -a
# shellcheck source=/dev/null
source "${ENV_LOCAL}"
set +a
cd "${PROJECT_ROOT}"
npx tsx src/scripts/ingest-cli.ts >> /tmp/tokenburn-sync.log 2>&1
`,
);
fs.chmodSync(syncSh, 0o755);
ok("scripts/sync.sh written");

// 6. Write launchd plist
fs.mkdirSync(path.dirname(PLIST_PATH), { recursive: true });
fs.writeFileSync(
  PLIST_PATH,
  `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${PLIST_LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/bash</string>
    <string>${syncSh}</string>
  </array>
  <key>StartInterval</key><integer>300</integer>
  <key>RunAtLoad</key><true/>
  <key>StandardOutPath</key><string>/tmp/tokenburn-sync.log</string>
  <key>StandardErrorPath</key><string>/tmp/tokenburn-sync-error.log</string>
</dict>
</plist>
`,
);
ok(`launchd plist → ~/Library/LaunchAgents/${PLIST_LABEL}.plist`);

// 7. Load the agent
try {
  execFileSync("launchctl", ["unload", PLIST_PATH], { stdio: "ignore" });
} catch { /* not loaded yet, that's fine */ }
try {
  execFileSync("launchctl", ["load", PLIST_PATH]);
  ok("launchd agent loaded — syncs every 5 min");
} catch {
  console.warn(`  ! Could not load agent. Run manually: launchctl load "${PLIST_PATH}"`);
}

console.log(`
Setup complete!

Next steps:
  1. npm run ingest                         seed DB from local logs
  2. vercel env add TURSO_URL               add to Vercel (paste: ${url})
  3. vercel env add TURSO_AUTH_TOKEN        add to Vercel (redacted)
  4. npm run deploy                         ship to tokenburn.dreytools.com

Mac auto-syncs every 5 min. Logs: /tmp/tokenburn-sync.log
`);
