import fs from "node:fs";
import path from "node:path";
import { ingestAll, defaultLogsRoot } from "../lib/ingest";
import { ensureSchema } from "../lib/db";

// tsx doesn't load Next.js env files — read .env.local manually when running as CLI
const envFile = path.join(__dirname, "../../.env.local");
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf8").split("\n")) {
    const m = line.match(/^([^#=\s][^=]*)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

async function main(): Promise<void> {
  const force = process.argv.includes("--force");
  const root = defaultLogsRoot();
  console.log(`tokenburn ingest — root: ${root}${force ? " (force)" : ""}`);
  await ensureSchema();
  const stats = await ingestAll({ root, force });
  console.log(`scanned: ${stats.filesScanned}  new/changed: ${stats.filesNew}`);
  console.log(`turns +${stats.turnsAdded}  injections +${stats.injectionsAdded}  errors: ${stats.errors}`);
  console.log(`done in ${(stats.durationMs / 1000).toFixed(1)}s`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
