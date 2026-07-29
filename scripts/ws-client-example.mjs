/**
 * Cliente de ejemplo para el WebSocket de telemetría.
 *
 * Uso:
 *   npm run ws:example
 *   node scripts/ws-client-example.mjs
 *   node scripts/ws-client-example.mjs BUS-01
 *
 * Requiere `npm run dev` (el hub arranca con Next en el puerto WS_PORT, default 3001).
 */

import WebSocket from "ws";

const port = process.env.WS_PORT || 3001;
const deviceId = process.argv[2] || null;
const url = new URL(`ws://127.0.0.1:${port}/ws`);
url.searchParams.set("subscribe", "latest");
if (deviceId) url.searchParams.set("device_id", deviceId);

console.log("Conectando a", url.toString());

const ws = new WebSocket(url);

ws.on("open", () => {
  console.log("Conectado. Enviando subscribe explícito…");
  ws.send(
    JSON.stringify({
      action: "subscribe",
      topic: "latest",
      device_id: deviceId,
    }),
  );
});

ws.on("message", (raw) => {
  const text = raw.toString("utf8");
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    console.log("RAW:", text);
    return;
  }

  if (parsed.type === "telemetry.latest") {
    console.log(
      `\n[${parsed.fetched_at}] telemetry.latest · ${parsed.count} device(s)`,
    );
    for (const doc of parsed.data || []) {
      const can = doc.telemetry_can || {};
      const loc = doc.location || {};
      console.log(
        `  ${doc.device_id}  SoC ${can.soc_percentage}%  ${can.total_voltage_V}V  ${can.realtime_power_kW}kW  GPS ${loc.latitude},${loc.longitude}`,
      );
    }
    return;
  }

  console.log(JSON.stringify(parsed, null, 2));
});

ws.on("error", (err) => {
  console.error("Error WS:", err.message);
  console.error("¿Está corriendo `npm run dev`?");
});

ws.on("close", () => {
  console.log("Conexión cerrada");
  process.exit(0);
});
