import { NextResponse } from "next/server";
import { getCollection } from "@/lib/mongodb";
import type { GpsDocument } from "@/lib/types";
import {
  dayIsoBounds,
  isBeforeDataCutoff,
  isValidYmd,
  withIsoCutoff,
} from "@/lib/time-range";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function serializeDoc(doc: Record<string, unknown>): GpsDocument {
  const telemetry = (doc.telemetry_can || {}) as Record<string, unknown>;
  const location = (doc.location || {}) as Record<string, unknown>;

  return {
    _id: String(doc._id),
    device_id: String(doc.device_id ?? ""),
    timestamp_iso: String(doc.timestamp_iso ?? ""),
    timestamp_unix: Number(doc.timestamp_unix ?? 0),
    status_gps: String(doc.status_gps ?? ""),
    location: {
      latitude: Number(location.latitude ?? 0),
      longitude: Number(location.longitude ?? 0),
      speed_kmh: Number(location.speed_kmh ?? 0),
    },
    telemetry_can: {
      total_voltage_V: Number(telemetry.total_voltage_V ?? 0),
      realtime_power_kW: Number(telemetry.realtime_power_kW ?? 0),
      total_current_A: Number(telemetry.total_current_A ?? 0),
      cumulative_charge_kWh: Number(telemetry.cumulative_charge_kWh ?? 0),
      highest_cell_voltage_V: Number(telemetry.highest_cell_voltage_V ?? 0),
      highest_cell_index: Number(telemetry.highest_cell_index ?? 0),
      lowest_cell_voltage_V: Number(telemetry.lowest_cell_voltage_V ?? 0),
      lowest_cell_index: Number(telemetry.lowest_cell_index ?? 0),
      soc_percentage: Number(telemetry.soc_percentage ?? 0),
      charging_status: String(telemetry.charging_status ?? "UNKNOWN"),
      highest_temp_probe_index: Number(telemetry.highest_temp_probe_index ?? 0),
      maximum_temp_value_C: Number(telemetry.maximum_temp_value_C ?? 0),
      lowest_temp_probe_index: Number(telemetry.lowest_temp_probe_index ?? 0),
      minimum_temp_value_C: Number(telemetry.minimum_temp_value_C ?? 0),
    },
    servidor_recibido_at: String(doc.servidor_recibido_at ?? ""),
  };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const deviceId = searchParams.get("device_id");
    const date = searchParams.get("date");
    const collection = await getCollection();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const match: Record<string, any> = {};
    if (deviceId) match.device_id = deviceId;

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

    const docs = await collection
      .aggregate([
        { $match: match },
        { $sort: { timestamp_unix: -1 } },
        {
          $group: {
            _id: "$device_id",
            doc: { $first: "$$ROOT" },
          },
        },
        { $replaceRoot: { newRoot: "$doc" } },
        { $sort: { device_id: 1 } },
      ])
      .toArray();

    const data = docs.map((d) => serializeDoc(d as Record<string, unknown>));

    return NextResponse.json({
      ok: true,
      count: data.length,
      date: date || null,
      data,
      fetched_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[API /telemetry/latest]", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
