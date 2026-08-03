import { NextResponse } from "next/server";
import { getCollection } from "@/lib/mongodb";
import {
  dayIsoBounds,
  isBeforeDataCutoff,
  isValidYmd,
  withIsoCutoff,
  withUnixCutoff,
} from "@/lib/time-range";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type TrackPoint = {
  lat: number;
  lon: number;
  speed_kmh: number;
  timestamp_iso: string;
  timestamp_unix: number;
};

function isValidCoord(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    !(lat === 0 && lon === 0) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180
  );
}

function downsample(points: TrackPoint[], maxPoints: number): TrackPoint[] {
  if (points.length <= maxPoints) return points;
  const step = Math.ceil(points.length / maxPoints);
  const out: TrackPoint[] = [];
  for (let i = 0; i < points.length; i += step) out.push(points[i]);
  const last = points[points.length - 1];
  if (out[out.length - 1] !== last) out.push(last);
  return out;
}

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
    const maxPoints = Math.min(Number(searchParams.get("max") || 800), 2000);

    if (!deviceId) {
      return NextResponse.json(
        { ok: false, error: "device_id is required" },
        { status: 400 },
      );
    }

    const collection = await getCollection();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const match: Record<string, any> = {
      device_id: deviceId,
      "location.latitude": { $ne: 0 },
      "location.longitude": { $ne: 0 },
    };

    if (mode === "day") {
      if (!date || !isValidYmd(date)) {
        return NextResponse.json(
          { ok: false, error: "date=YYYY-MM-DD required for day mode" },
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
          timestamp_iso: withIsoCutoff(),
        },
        { sort: { timestamp_iso: -1 }, projection: { timestamp_unix: 1 } },
      );
      const anchor = Number(latest?.timestamp_unix ?? Date.now());
      match.timestamp_unix = {
        $gte: withUnixCutoff(anchor - windowMin * 60 * 1000),
      };
      // Evita que puntos con reloj adelantado entren a la ventana en vivo.
      match.timestamp_iso = withIsoCutoff();
    }

    const docs = await collection
      .find(match, {
        projection: {
          timestamp_iso: 1,
          timestamp_unix: 1,
          location: 1,
        },
        sort: { timestamp_iso: 1 },
        limit: 20000,
      })
      .toArray();

    const raw: TrackPoint[] = [];
    for (const doc of docs) {
      const lat = Number(doc.location?.latitude ?? 0);
      const lon = Number(doc.location?.longitude ?? 0);
      if (!isValidCoord(lat, lon)) continue;
      raw.push({
        lat,
        lon,
        speed_kmh: Number(doc.location?.speed_kmh ?? 0),
        timestamp_iso: String(doc.timestamp_iso ?? ""),
        timestamp_unix: Number(doc.timestamp_unix ?? 0),
      });
    }

    const route = downsample(raw, maxPoints);
    const current = route.length ? route[route.length - 1] : null;

    // También intenta último punto absoluto del device (aunque esté fuera de ventana)
    let live = current;
    if (mode === "realtime") {
      const lastDoc = await collection.findOne(
        {
          device_id: deviceId,
          timestamp_iso: withIsoCutoff(),
          "location.latitude": { $ne: 0 },
          "location.longitude": { $ne: 0 },
        },
        {
          sort: { timestamp_iso: -1 },
          projection: { timestamp_iso: 1, timestamp_unix: 1, location: 1 },
        },
      );
      if (lastDoc) {
        const lat = Number(lastDoc.location?.latitude ?? 0);
        const lon = Number(lastDoc.location?.longitude ?? 0);
        if (isValidCoord(lat, lon)) {
          live = {
            lat,
            lon,
            speed_kmh: Number(lastDoc.location?.speed_kmh ?? 0),
            timestamp_iso: String(lastDoc.timestamp_iso ?? ""),
            timestamp_unix: Number(lastDoc.timestamp_unix ?? 0),
          };
        }
      }
    }

    return NextResponse.json({
      ok: true,
      device_id: deviceId,
      mode,
      date: mode === "day" ? date : null,
      window_min: mode === "realtime" ? windowMin : null,
      total_matched: raw.length,
      count: route.length,
      current: live,
      route,
      fetched_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[API /telemetry/track]", error);
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
