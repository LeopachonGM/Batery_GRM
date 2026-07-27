import { NextResponse } from "next/server";
import { getCollection } from "@/lib/mongodb";
import { HISTORY_PROJECTION, toHistoryPoint } from "@/lib/telemetry";
import {
  DATA_CUTOFF_ISO,
  dayIsoBounds,
  isBeforeDataCutoff,
  isValidYmd,
  withIsoCutoff,
  withUnixCutoff,
} from "@/lib/time-range";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_POINTS = 360;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const deviceId = searchParams.get("device_id");
    const mode = searchParams.get("mode") || "realtime";
    const date = searchParams.get("date");
    const windowMin = Math.min(
      Math.max(Number(searchParams.get("window") || 60), 5),
      24 * 60,
    );
    const limit = Math.min(Number(searchParams.get("limit") || MAX_POINTS), 800);

    if (!deviceId) {
      return NextResponse.json(
        { ok: false, error: "device_id is required" },
        { status: 400 },
      );
    }

    const collection = await getCollection();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const match: Record<string, any> = { device_id: deviceId };

    if (mode === "day") {
      if (!date || !isValidYmd(date)) {
        return NextResponse.json(
          { ok: false, error: "date=YYYY-MM-DD is required for day mode" },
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
      const latest = await collection.findOne(
        {
          device_id: deviceId,
          timestamp_iso: { $gte: DATA_CUTOFF_ISO },
        },
        { sort: { timestamp_unix: -1 }, projection: { timestamp_unix: 1 } },
      );
      const anchor = Number(latest?.timestamp_unix ?? Date.now());
      match.timestamp_unix = {
        $gte: withUnixCutoff(anchor - windowMin * 60 * 1000),
      };
    }

    const total = await collection.countDocuments(match);

    let data;
    if (mode === "day" && total > MAX_POINTS) {
      const bucketMs = Math.max(
        60_000,
        Math.ceil((24 * 60 * 60 * 1000) / MAX_POINTS),
      );
      const docs = await collection
        .aggregate([
          { $match: match },
          { $sort: { timestamp_unix: 1 } },
          {
            $group: {
              _id: {
                $toLong: {
                  $divide: ["$timestamp_unix", bucketMs],
                },
              },
              doc: { $last: "$$ROOT" },
            },
          },
          { $replaceRoot: { newRoot: "$doc" } },
          { $project: HISTORY_PROJECTION },
          { $sort: { timestamp_unix: 1 } },
        ])
        .toArray();
      data = docs.map((d) => toHistoryPoint(d));
    } else {
      const docs = await collection
        .find(match, {
          projection: HISTORY_PROJECTION,
          sort: { timestamp_unix: -1 },
          limit,
        })
        .toArray();
      data = docs.map((d) => toHistoryPoint(d)).reverse();
    }

    return NextResponse.json({
      ok: true,
      device_id: deviceId,
      mode,
      date: mode === "day" ? date : null,
      window_min: mode === "realtime" ? windowMin : null,
      total_matched: total,
      count: data.length,
      data,
      fetched_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[API /telemetry/history]", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
