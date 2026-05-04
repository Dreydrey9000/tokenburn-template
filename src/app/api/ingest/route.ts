import { NextResponse } from "next/server";
import { ingestAll, defaultLogsRoot } from "@/lib/ingest";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { force?: boolean };
  const stats = await ingestAll({ root: defaultLogsRoot(), force: body.force });
  return NextResponse.json(stats);
}

export async function GET() {
  return NextResponse.json({ message: "POST to trigger ingest", root: defaultLogsRoot() });
}
