import { NextResponse } from "next/server";
import { getCollection } from "@/lib/mongodb";
import {
  buildChargingSessions,
  CHARGING_STATUS,
  toSeries,
  type ChargingSessionDetail,
} from "@/lib/charging";
import {
  dayIsoBounds,
  isBeforeDataCutoff,
  isValidYmd,
  withIsoCutoff,
} from "@/lib/time-range";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const deviceId = searchParams.get("device_id");
    const date = searchParams.get("date");
    const sessionId = searchParams.get("session_id");
    const limit = Math.min(Number(searchParams.get("limit") || 30), 80);

    if (!deviceId) {
      return NextResponse.json(
        { ok: false, error: "device_id is required" },
        { status: 400 },
      );
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const match: Record<string, any> = {
      device_id: deviceId,
      "telemetry_can.charging_status": {
        $in: [CHARGING_STATUS, "CHARGER"],
      },
    };

    if (date) {
      if (!isValidYmd(date)) {
        return NextResponse.json(
          { ok: false, error: "date must be YYYY-MM-DD" },
          { status: 400 },
        );
      }
      if (isBeforeDataCutoff(date)) {
        return NextResponse.json(
          { ok: false, error: "date must be on or after 2026-07-22" },
          { status: 400 },
        );
      }
      const { start, end } = dayIsoBounds(date);
      match.timestamp_iso = withIsoCutoff({ $gte: start, $lte: end });
    } else {
      match.timestamp_iso = withIsoCutoff();
    }

    const collection = await getCollection();
    const docs = await collection
      .find(match, {
        projection: {
          device_id: 1,
          timestamp_iso: 1,
          timestamp_unix: 1,
          "telemetry_can.soc_percentage": 1,
          "telemetry_can.total_voltage_V": 1,
          "telemetry_can.total_current_A": 1,
          "telemetry_can.realtime_power_kW": 1,
          "telemetry_can.maximum_temp_value_C": 1,
          "telemetry_can.minimum_temp_value_C": 1,
          "telemetry_can.highest_temp_probe_index": 1,
          "telemetry_can.lowest_temp_probe_index": 1,
          "telemetry_can.highest_cell_voltage_V": 1,
          "telemetry_can.lowest_cell_voltage_V": 1,
          "telemetry_can.highest_cell_index": 1,
          "telemetry_can.lowest_cell_index": 1,
        },
        sort: { timestamp_unix: 1 },
        limit: 20000,
      })
      .toArray();

    const typed = docs.map((d) => ({
      device_id: String(d.device_id),
      timestamp_iso: String(d.timestamp_iso),
      timestamp_unix: Number(d.timestamp_unix),
      telemetry_can: d.telemetry_can as Record<string, number> | undefined,
    }));

    const sessions = buildChargingSessions(typed, limit);

    let detail: ChargingSessionDetail | null = null;
    const targetId = sessionId || sessions[0]?.id || null;

    if (targetId) {
      const summary = sessions.find((s) => s.id === targetId) || sessions[0];
      if (summary) {
        const seriesDocs = typed.filter(
          (d) =>
            d.timestamp_unix >= summary.start_unix &&
            d.timestamp_unix <= summary.end_unix,
        );
        detail = {
          ...summary,
          series: toSeries(seriesDocs),
        };
      }
    }

    return NextResponse.json({
      ok: true,
      device_id: deviceId,
      status_filter: [CHARGING_STATUS, "CHARGER"],
      date: date || null,
      total_points: typed.length,
      sessions,
      selected: detail,
      fetched_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[API /telemetry/charging]", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
