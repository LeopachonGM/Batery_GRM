import { getCollection } from "@/lib/mongodb";
import { serializeGpsDocument } from "@/lib/serialize-gps";
import type { GpsDocument } from "@/lib/types";
import {
  dayIsoBounds,
  isBeforeDataCutoff,
  isValidYmd,
  withIsoCutoff,
} from "@/lib/time-range";

export type LatestTelemetryPayload = {
  ok: true;
  count: number;
  date: string | null;
  device_id: string | null;
  data: GpsDocument[];
  fetched_at: string;
};

export async function fetchLatestTelemetry(opts?: {
  deviceId?: string | null;
  date?: string | null;
}): Promise<LatestTelemetryPayload> {
  const deviceId = opts?.deviceId || null;
  const date = opts?.date || null;
  const collection = await getCollection();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const match: Record<string, any> = {};
  if (deviceId) match.device_id = deviceId;

  if (date) {
    if (!isValidYmd(date)) {
      throw new Error("date must be YYYY-MM-DD");
    }
    if (isBeforeDataCutoff(date)) {
      throw new Error("date must be on or after 2026-07-22");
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

  const data = docs.map((d) => serializeGpsDocument(d as Record<string, unknown>));

  return {
    ok: true,
    count: data.length,
    date,
    device_id: deviceId,
    data,
    fetched_at: new Date().toISOString(),
  };
}
