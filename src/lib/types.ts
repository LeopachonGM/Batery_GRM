export interface GpsLocation {
  latitude: number;
  longitude: number;
  speed_kmh: number;
}

export interface TelemetryCan {
  total_voltage_V: number;
  realtime_power_kW: number;
  total_current_A: number;
  cumulative_charge_kWh: number;
  highest_cell_voltage_V: number;
  highest_cell_index: number;
  lowest_cell_voltage_V: number;
  lowest_cell_index: number;
  soc_percentage: number;
  charging_status: string;
  highest_temp_probe_index: number;
  maximum_temp_value_C: number;
  lowest_temp_probe_index: number;
  minimum_temp_value_C: number;
}

export interface GpsDocument {
  _id: string;
  device_id: string;
  timestamp_iso: string;
  timestamp_unix: number;
  status_gps: string;
  location: GpsLocation;
  telemetry_can: TelemetryCan;
  servidor_recibido_at: string;
}

export interface DeviceSummary {
  device_id: string;
  last_seen: string;
  soc: number;
  voltage: number;
  charging_status: string;
  status_gps: string;
}

export interface HistoryPoint {
  timestamp_iso: string;
  timestamp_unix: number;
  soc_percentage: number;
  total_voltage_V: number;
  total_current_A: number;
  realtime_power_kW: number;
  maximum_temp_value_C: number;
  minimum_temp_value_C: number;
  highest_cell_voltage_V: number;
  lowest_cell_voltage_V: number;
  highest_cell_index: number;
  lowest_cell_index: number;
}
