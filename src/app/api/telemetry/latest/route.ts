import { NextResponse } from "next/server";
import { fetchLatestTelemetry } from "@/lib/telemetry-latest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const deviceId = searchParams.get("device_id");
    const date = searchParams.get("date");

    const payload = await fetchLatestTelemetry({ deviceId, date });

    return NextResponse.json(payload);
  } catch (error) {
    console.error("[API /telemetry/latest]", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    const badRequest =
      message.includes("date must be") || message.includes("YYYY-MM-DD");
    return NextResponse.json(
      { ok: false, error: message },
      { status: badRequest ? 400 : 500 },
    );
  }
}
