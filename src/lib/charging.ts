import type { HistoryPoint } from "@/lib/types";

export type ChargingSessionSummary = {
  id: string;
  device_id: string;
  start_iso: string;
  end_iso: string;
  start_unix: number;
  end_unix: number;
  duration_min: number;
  points: number;
  soc_start: number;
  soc_end: number;
  soc_delta: number;
  voltage_avg: number;
  current_avg: number;
  power_avg: number;
  power_max: number;
  temp_max: number;
  temp_min: number;
  temp_high_probe: number;
  temp_low_probe: number;
  energy_kwh_est: number;
  cell_delta_start_mV: number;
  cell_delta_end_mV: number;
  cell_delta_max_mV: number;
  cell_delta_avg_mV: number;
  cell_high_start_V: number;
  cell_low_start_V: number;
  cell_high_end_V: number;
  cell_low_end_V: number;
  cell_high_index_end: number;
  cell_low_index_end: number;
};

export type ChargingSessionDetail = ChargingSessionSummary & {
  series: HistoryPoint[];
};

type ChargeDoc = {
  device_id: string;
  timestamp_iso: string;
  timestamp_unix: number;
  telemetry_can?: {
    soc_percentage?: number;
    total_voltage_V?: number;
    total_current_A?: number;
    realtime_power_kW?: number;
    maximum_temp_value_C?: number;
    minimum_temp_value_C?: number;
    highest_cell_voltage_V?: number;
    lowest_cell_voltage_V?: number;
    highest_cell_index?: number;
    lowest_cell_index?: number;
    highest_temp_probe_index?: number;
    lowest_temp_probe_index?: number;
  };
};

const GAP_MS = 3 * 60 * 1000;

function num(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function cellDeltaMv(high: number, low: number): number {
  return (high - low) * 1000;
}

export function buildChargingSessions(
  docs: ChargeDoc[],
  maxSessions = 40,
): ChargingSessionSummary[] {
  if (!docs.length) return [];

  const sorted = [...docs].sort((a, b) => a.timestamp_unix - b.timestamp_unix);
  const groups: ChargeDoc[][] = [];
  let current: ChargeDoc[] = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const doc = sorted[i];
    if (doc.timestamp_unix - prev.timestamp_unix > GAP_MS) {
      groups.push(current);
      current = [doc];
    } else {
      current.push(doc);
    }
  }
  groups.push(current);

  return groups
    .filter((g) => g.length >= 2)
    .map((g, idx) => summarizeGroup(g, idx))
    .sort((a, b) => b.start_unix - a.start_unix)
    .slice(0, maxSessions);
}

function summarizeGroup(
  group: ChargeDoc[],
  idx: number,
): ChargingSessionSummary {
  const first = group[0];
  const last = group[group.length - 1];
  const durationMs = Math.max(0, last.timestamp_unix - first.timestamp_unix);
  const durationMin = durationMs / 60000;

  let voltageSum = 0;
  let currentSum = 0;
  let powerSum = 0;
  let powerMax = -Infinity;
  let tempMax = -Infinity;
  let tempMin = Infinity;
  let tempHighProbe = 0;
  let tempLowProbe = 0;
  let energy = 0;
  let deltaSum = 0;
  let deltaMax = -Infinity;

  for (let i = 0; i < group.length; i++) {
    const t = group[i].telemetry_can || {};
    const v = num(t.total_voltage_V);
    const a = num(t.total_current_A);
    const p = num(t.realtime_power_kW);
    const tmax = num(t.maximum_temp_value_C, NaN);
    const tmin = num(t.minimum_temp_value_C, NaN);
    const high = num(t.highest_cell_voltage_V);
    const low = num(t.lowest_cell_voltage_V);
    const delta = cellDeltaMv(high, low);

    voltageSum += v;
    currentSum += a;
    powerSum += p;
    powerMax = Math.max(powerMax, p);
    deltaSum += delta;
    deltaMax = Math.max(deltaMax, delta);
    if (Number.isFinite(tmax) && tmax >= tempMax) {
      tempMax = tmax;
      tempHighProbe = num(t.highest_temp_probe_index);
    }
    if (Number.isFinite(tmin) && tmin <= tempMin) {
      tempMin = tmin;
      tempLowProbe = num(t.lowest_temp_probe_index);
    }

    if (i > 0) {
      const dtH =
        (group[i].timestamp_unix - group[i - 1].timestamp_unix) / 3_600_000;
      const prevP = num(group[i - 1].telemetry_can?.realtime_power_kW);
      energy += ((Math.abs(prevP) + Math.abs(p)) / 2) * dtH;
    }
  }

  const n = group.length;
  const socStart = num(first.telemetry_can?.soc_percentage);
  const socEnd = num(last.telemetry_can?.soc_percentage);
  const highStart = num(first.telemetry_can?.highest_cell_voltage_V);
  const lowStart = num(first.telemetry_can?.lowest_cell_voltage_V);
  const highEnd = num(last.telemetry_can?.highest_cell_voltage_V);
  const lowEnd = num(last.telemetry_can?.lowest_cell_voltage_V);

  return {
    id: `${first.device_id}_${first.timestamp_unix}_${idx}`,
    device_id: first.device_id,
    start_iso: first.timestamp_iso,
    end_iso: last.timestamp_iso,
    start_unix: first.timestamp_unix,
    end_unix: last.timestamp_unix,
    duration_min: Number(durationMin.toFixed(1)),
    points: n,
    soc_start: socStart,
    soc_end: socEnd,
    soc_delta: Number((socEnd - socStart).toFixed(1)),
    voltage_avg: Number((voltageSum / n).toFixed(1)),
    current_avg: Number((currentSum / n).toFixed(1)),
    power_avg: Number((powerSum / n).toFixed(1)),
    power_max: Number((Number.isFinite(powerMax) ? powerMax : 0).toFixed(1)),
    temp_max: Number((Number.isFinite(tempMax) ? tempMax : 0).toFixed(1)),
    temp_min: Number((Number.isFinite(tempMin) ? tempMin : 0).toFixed(1)),
    temp_high_probe: tempHighProbe,
    temp_low_probe: tempLowProbe,
    energy_kwh_est: Number(energy.toFixed(2)),
    cell_delta_start_mV: Number(cellDeltaMv(highStart, lowStart).toFixed(1)),
    cell_delta_end_mV: Number(cellDeltaMv(highEnd, lowEnd).toFixed(1)),
    cell_delta_max_mV: Number(
      (Number.isFinite(deltaMax) ? deltaMax : 0).toFixed(1),
    ),
    cell_delta_avg_mV: Number((deltaSum / n).toFixed(1)),
    cell_high_start_V: Number(highStart.toFixed(3)),
    cell_low_start_V: Number(lowStart.toFixed(3)),
    cell_high_end_V: Number(highEnd.toFixed(3)),
    cell_low_end_V: Number(lowEnd.toFixed(3)),
    cell_high_index_end: num(last.telemetry_can?.highest_cell_index),
    cell_low_index_end: num(last.telemetry_can?.lowest_cell_index),
  };
}

export function toSeries(docs: ChargeDoc[]): HistoryPoint[] {
  return docs
    .slice()
    .sort((a, b) => a.timestamp_unix - b.timestamp_unix)
    .map((doc) => {
      const t = doc.telemetry_can || {};
      return {
        timestamp_iso: doc.timestamp_iso,
        timestamp_unix: doc.timestamp_unix,
        soc_percentage: num(t.soc_percentage),
        total_voltage_V: num(t.total_voltage_V),
        total_current_A: num(t.total_current_A),
        realtime_power_kW: num(t.realtime_power_kW),
        maximum_temp_value_C: num(t.maximum_temp_value_C),
        minimum_temp_value_C: num(t.minimum_temp_value_C),
        highest_cell_voltage_V: num(t.highest_cell_voltage_V),
        lowest_cell_voltage_V: num(t.lowest_cell_voltage_V),
        highest_cell_index: num(t.highest_cell_index),
        lowest_cell_index: num(t.lowest_cell_index),
      };
    });
}

export const CHARGING_STATUS = "CHARGING";
