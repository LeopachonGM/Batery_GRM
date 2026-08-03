/** Bounds for a calendar day as stored in timestamp_iso ("YYYY-MM-DD HH:mm:ss.SSS").
 *  Por defecto: 00:00:00.000 → 23:59:59.999.
 *  Si la fecha es hoy, el extremo superior se acota a "ahora" para devolver
 *  desde el primer registro del día hasta el último disponible (día parcial).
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

/** Reloj actual en America/Bogota como "YYYY-MM-DD HH:mm:ss.SSS". */
export function nowIso(skewMs = 0): string {
  const bogota = new Date(Date.now() - 5 * 60 * 60 * 1000 + skewMs);
  const iso = bogota.toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 23)}`;
}

/** Holgura para relojes de dispositivo ligeramente adelantados. */
const CLOCK_SKEW_MS = 2 * 60 * 1000;

/**
 * Límites de consulta de un día calendario.
 * Para el día actual, $lte se acota a ahora (+2 min de holgura por desfase de reloj)
 * para no exigir que el día haya cerrado a 23:59:59.
 */
export function dayIsoBounds(dateYmd: string): { start: string; end: string } {
  const start = `${dateYmd} 00:00:00.000`;
  const endOfDay = `${dateYmd} 23:59:59.999`;
  if (dateYmd !== todayYmd()) {
    return { start, end: endOfDay };
  }
  const endNow = nowIso(CLOCK_SKEW_MS);
  return { start, end: endNow < endOfDay ? endNow : endOfDay };
}

export function isValidYmd(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** true si la fecha YYYY-MM-DD es anterior al cutoff de datos. */
export function isBeforeDataCutoff(dateYmd: string): boolean {
  return dateYmd < DATA_CUTOFF_YMD;
}

/**
 * Fusiona un filtro de timestamp_iso con el cutoff mínimo y un tope en "ahora".
 * El tope evita que registros con reloj adelantado (p. ej. 16:59 cuando son las 12:06)
 * ganen el sort de "último dato".
 */
export function withIsoCutoff(bounds?: {
  $gte?: string;
  $lte?: string;
}): { $gte: string; $lte: string } {
  const gte =
    bounds?.$gte && bounds.$gte > DATA_CUTOFF_ISO
      ? bounds.$gte
      : DATA_CUTOFF_ISO;
  const nowCap = nowIso(CLOCK_SKEW_MS);
  const lte =
    bounds?.$lte !== undefined && bounds.$lte < nowCap ? bounds.$lte : nowCap;
  return { $gte: gte, $lte: lte };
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
