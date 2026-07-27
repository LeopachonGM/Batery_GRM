import { NextResponse } from "next/server";
import { getCollection } from "@/lib/mongodb";
import { DATA_CUTOFF_ISO } from "@/lib/time-range";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const collection = await getCollection();

    const devices = await collection
      .aggregate([
        { $match: { timestamp_iso: { $gte: DATA_CUTOFF_ISO } } },
        { $sort: { timestamp_unix: -1 } },
        {
          $group: {
            _id: "$device_id",
            last_seen: { $first: "$timestamp_iso" },
            soc: { $first: "$telemetry_can.soc_percentage" },
            voltage: { $first: "$telemetry_can.total_voltage_V" },
            charging_status: { $first: "$telemetry_can.charging_status" },
            status_gps: { $first: "$status_gps" },
          },
        },
        { $sort: { _id: 1 } },
      ])
      .toArray();

    const data = devices.map((d) => ({
      device_id: String(d._id),
      last_seen: String(d.last_seen ?? ""),
      soc: Number(d.soc ?? 0),
      voltage: Number(d.voltage ?? 0),
      charging_status: String(d.charging_status ?? "UNKNOWN"),
      status_gps: String(d.status_gps ?? ""),
    }));

    return NextResponse.json({
      ok: true,
      count: data.length,
      data,
      fetched_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[API /devices]", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
