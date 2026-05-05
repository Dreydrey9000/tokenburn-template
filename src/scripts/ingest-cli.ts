import { ingestAll, defaultLogsRoot } from "../lib/ingest";
import { ensureSchema } from "../lib/db";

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
