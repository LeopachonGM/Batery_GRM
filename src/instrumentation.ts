export async function register() {
  // Edge no soporta el hub WS (Mongo/SSH/ws).
  if (process.env.NEXT_RUNTIME === "edge") return;
  if (process.env.WS_ENABLED === "0") return;

  const { startTelemetryWsHub } = await import("@/lib/ws-hub");
  startTelemetryWsHub();
}
