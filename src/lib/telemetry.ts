import type { HistoryPoint } from "@/lib/types";

type RawDoc = {
  timestamp_iso?: unknown;
  timestamp_unix?: unknown;
  telemetry_can?: Record<string, unknown> | null;
};

export function toHistoryPoint(doc: RawDoc): HistoryPoint {
  const t = (doc.telemetry_can || {}) as Record<string, number>;
  return {
    timestamp_iso: String(doc.timestamp_iso ?? ""),
    timestamp_unix: Number(doc.timestamp_unix ?? 0),
    soc_percentage: Number(t.soc_percentage ?? 0),
    total_voltage_V: Number(t.total_voltage_V ?? 0),
    total_current_A: Number(t.total_current_A ?? 0),
    realtime_power_kW: Number(t.realtime_power_kW ?? 0),
    maximum_temp_value_C: Number(t.maximum_temp_value_C ?? 0),
    minimum_temp_value_C: Number(t.minimum_temp_value_C ?? 0),
    highest_cell_voltage_V: Number(t.highest_cell_voltage_V ?? 0),
    lowest_cell_voltage_V: Number(t.lowest_cell_voltage_V ?? 0),
    highest_cell_index: Number(t.highest_cell_index ?? 0),
    lowest_cell_index: Number(t.lowest_cell_index ?? 0),
  };
}

const HISTORY_PROJECTION = {
  timestamp_iso: 1,
  timestamp_unix: 1,
  "telemetry_can.soc_percentage": 1,
  "telemetry_can.total_voltage_V": 1,
  "telemetry_can.total_current_A": 1,
  "telemetry_can.realtime_power_kW": 1,
  "telemetry_can.maximum_temp_value_C": 1,
  "telemetry_can.minimum_temp_value_C": 1,
  "telemetry_can.highest_cell_voltage_V": 1,
  "telemetry_can.lowest_cell_voltage_V": 1,
  "telemetry_can.highest_cell_index": 1,
  "telemetry_can.lowest_cell_index": 1,
} as const;

export { HISTORY_PROJECTION };
