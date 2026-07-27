/** Bounds for a calendar day as stored in timestamp_iso ("YYYY-MM-DD HH:mm:ss.SSS").
 *  Range: 00:00:00.000 → 23:59:59.999 (cubre el día completo).
 */

/** Primer día con datos válidos. Todo lo anterior se ignora. */
export const DATA_CUTOFF_YMD = "2026-07-22";

/** Inicio del cutoff en el formato de timestamp_iso. */
export const DATA_CUTOFF_ISO = `${DATA_CUTOFF_YMD} 00:00:00.000`;

/**
 * Equivalente unix (ms) del cutoff en America/Bogota (UTC-5, sin DST).
 * Usado en consultas realtime por timestamp_unix.
 */
export const DATA_CUTOFF_UNIX = Date.parse("2026-07-22T05:00:00.000Z");

export function dayIsoBounds(dateYmd: string): { start: string; end: string } {
  return {
    start: `${dateYmd} 00:00:00.000`,
    end: `${dateYmd} 23:59:59.999`,
  };
}

export function isValidYmd(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** true si la fecha YYYY-MM-DD es anterior al cutoff de datos. */
export function isBeforeDataCutoff(dateYmd: string): boolean {
  return dateYmd < DATA_CUTOFF_YMD;
}

/** Fusiona un filtro de timestamp_iso con el cutoff mínimo. */
export function withIsoCutoff(bounds?: {
  $gte?: string;
  $lte?: string;
}): { $gte: string; $lte?: string } {
  const gte =
    bounds?.$gte && bounds.$gte > DATA_CUTOFF_ISO
      ? bounds.$gte
      : DATA_CUTOFF_ISO;
  if (bounds?.$lte !== undefined) return { $gte: gte, $lte: bounds.$lte };
  return { $gte: gte };
}

/** Asegura que el $gte de timestamp_unix no baje del cutoff. */
export function withUnixCutoff(gteUnix: number): number {
  return Math.max(gteUnix, DATA_CUTOFF_UNIX);
}

export function todayYmd(timeZone = "America/Bogota"): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/** Fecha inicial segura para date pickers (hoy, o cutoff si hoy es anterior). */
export function defaultSelectableYmd(): string {
  const today = todayYmd();
  return today < DATA_CUTOFF_YMD ? DATA_CUTOFF_YMD : today;
}

export type ViewMode = "realtime" | "day";

export type RealtimeWindow = 15 | 60 | 180;

export const REALTIME_WINDOWS: { value: RealtimeWindow; label: string }[] = [
  { value: 15, label: "15 min" },
  { value: 60, label: "1 h" },
  { value: 180, label: "3 h" },
];
