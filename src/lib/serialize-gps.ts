import type { GpsDocument } from "@/lib/types";

export function serializeGpsDocument(
  doc: Record<string, unknown>,
): GpsDocument {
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
