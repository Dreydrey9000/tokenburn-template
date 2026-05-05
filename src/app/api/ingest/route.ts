import { NextResponse } from "next/server";
import { ingestStatus } from "@/lib/queries";

export const dynamic = "force-dynamic";

// Status endpoint — ingest runs locally on your Mac via `npm run ingest` or the launchd sync agent.
export async function GET() {
  const status = await ingestStatus();
  return NextResponse.json(status);
}

export async function POST() {
  return NextResponse.json(
    { error: "Ingest runs locally — npm run ingest (or the launchd agent syncs every 5 min)" },
    { status: 400 },
  );
}
