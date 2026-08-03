export function formatNumber(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return "—";
  return value.toLocaleString("es-CO", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatInteger(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return Math.round(value).toLocaleString("es-CO");
}

export function socTone(soc: number): "good" | "warn" | "critical" {
  if (soc >= 40) return "good";
  if (soc >= 20) return "warn";
  return "critical";
}

export function tempTone(temp: number): "good" | "warn" | "critical" {
  if (temp >= 45) return "critical";
  if (temp >= 38) return "warn";
  return "good";
}

export function cellDeltaMv(high: number, low: number): number {
  return (high - low) * 1000;
}

export function chargingLabel(status: string): string {
  const map: Record<string, string> = {
    NO_CHARGED: "Sin carga",
    CHARGING: "Cargando",
    CHARGER: "Cargando",
    CHARGED: "Cargado",
    DISCHARGING: "Descargando",
    DESCONOCIDO: "Desconocido",
  };
  return map[status] || status.replaceAll("_", " ");
}

/**
 * timestamp_iso en DB es hora America/Bogota sin offset ("YYYY-MM-DD HH:mm:ss.SSS").
 * fetched_at y similares vienen como ISO UTC con Z.
 */
function parseTelemetryTime(iso: string): Date | null {
  if (!iso) return null;
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(iso)) {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const normalized = (iso.includes("T") ? iso : iso.replace(" ", "T")).replace(
    /(\.\d{3})\d+$/,
    "$1",
  );
  const date = new Date(`${normalized}-05:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function shortTime(iso: string): string {
  if (!iso) return "—";
  const date = parseTelemetryTime(iso);
  if (!date) return iso.slice(11, 19) || iso;
  return date.toLocaleTimeString("es-CO", {
    timeZone: "America/Bogota",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function shortDateTime(iso: string): string {
  if (!iso) return "—";
  const date = parseTelemetryTime(iso);
  if (!date) return iso;
  return date.toLocaleString("es-CO", {
    timeZone: "America/Bogota",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}
