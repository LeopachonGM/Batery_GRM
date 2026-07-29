import http from "http";
import { WebSocketServer, type WebSocket } from "ws";
import { fetchLatestTelemetry } from "@/lib/telemetry-latest";

export type WsClientMessage =
  | { action: "subscribe"; topic?: "latest"; device_id?: string | null }
  | { action: "unsubscribe"; topic?: "latest" }
  | { action: "ping" };

type ClientState = {
  socket: WebSocket;
  subscribed: boolean;
  deviceId: string | null;
};

declare global {
  // eslint-disable-next-line no-var
  var __telemetryWsHub: { started: boolean; port: number } | undefined;
}

const DEFAULT_INTERVAL_MS = 3000;

function send(socket: WebSocket, payload: unknown) {
  if (socket.readyState !== socket.OPEN) return;
  socket.send(JSON.stringify(payload));
}

function parseMessage(raw: Buffer | ArrayBuffer | Buffer[]): WsClientMessage | null {
  try {
    const text = Buffer.isBuffer(raw)
      ? raw.toString("utf8")
      : Array.isArray(raw)
        ? Buffer.concat(raw).toString("utf8")
        : Buffer.from(raw).toString("utf8");
    const data = JSON.parse(text) as WsClientMessage;
    if (!data || typeof data !== "object" || !("action" in data)) return null;
    return data;
  } catch {
    return null;
  }
}

async function pushLatest(client: ClientState) {
  try {
    const payload = await fetchLatestTelemetry({
      deviceId: client.deviceId,
    });
    send(client.socket, {
      type: "telemetry.latest",
      ...payload,
    });
  } catch (error) {
    send(client.socket, {
      type: "error",
      ok: false,
      error: error instanceof Error ? error.message : "Unknown error",
      fetched_at: new Date().toISOString(),
    });
  }
}

/**
 * Arranca un WebSocket server en WS_PORT (default 3001).
 * Protocolo:
 *   → { "action": "subscribe", "device_id": "opcional" }
 *   → { "action": "unsubscribe" }
 *   → { "action": "ping" }
 *   ← { "type": "telemetry.latest", "ok": true, "data": [...GpsDocument], ... }
 */
export function startTelemetryWsHub(opts?: {
  port?: number;
  intervalMs?: number;
}): { port: number } | null {
  if (global.__telemetryWsHub?.started) {
    return { port: global.__telemetryWsHub.port };
  }

  const port = opts?.port ?? Number(process.env.WS_PORT || 3001);
  const intervalMs =
    opts?.intervalMs ?? Number(process.env.WS_INTERVAL_MS || DEFAULT_INTERVAL_MS);

  const clients = new Set<ClientState>();
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(
      JSON.stringify({
        ok: true,
        service: "sentinel-telemetry-ws",
        ws_path: "/ws",
        clients: clients.size,
        interval_ms: intervalMs,
      }),
    );
  });

  const wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", (socket, req) => {
    const url = new URL(req.url || "/ws", `http://${req.headers.host || "localhost"}`);
    const autoDevice = url.searchParams.get("device_id");
    const autoSub = url.searchParams.get("subscribe");

    const client: ClientState = {
      socket,
      subscribed: autoSub === "1" || autoSub === "latest" || autoSub === "true",
      deviceId: autoDevice,
    };
    clients.add(client);

    send(socket, {
      type: "welcome",
      ok: true,
      protocol: "sentinel-ws/v1",
      path: "/ws",
      topics: ["latest"],
      interval_ms: intervalMs,
      how_to: {
        subscribe: { action: "subscribe", device_id: null },
        unsubscribe: { action: "unsubscribe" },
        ping: { action: "ping" },
      },
      subscribed: client.subscribed,
      device_id: client.deviceId,
    });

    if (client.subscribed) {
      void pushLatest(client);
    }

    socket.on("message", (raw) => {
      const msg = parseMessage(raw as Buffer | ArrayBuffer | Buffer[]);
      if (!msg) {
        send(socket, { type: "error", ok: false, error: "Invalid JSON message" });
        return;
      }

      if (msg.action === "ping") {
        send(socket, { type: "pong", ok: true, at: new Date().toISOString() });
        return;
      }

      if (msg.action === "unsubscribe") {
        client.subscribed = false;
        send(socket, {
          type: "unsubscribed",
          ok: true,
          topic: "latest",
        });
        return;
      }

      if (msg.action === "subscribe") {
        client.subscribed = true;
        client.deviceId =
          typeof msg.device_id === "string" && msg.device_id
            ? msg.device_id
            : null;
        send(socket, {
          type: "subscribed",
          ok: true,
          topic: "latest",
          device_id: client.deviceId,
          interval_ms: intervalMs,
        });
        void pushLatest(client);
        return;
      }

      send(socket, { type: "error", ok: false, error: "Unknown action" });
    });

    socket.on("close", () => {
      clients.delete(client);
    });

    socket.on("error", () => {
      clients.delete(client);
    });
  });

  server.listen(port, "0.0.0.0", () => {
    console.log(
      `[ws] Telemetry WebSocket en ws://0.0.0.0:${port}/ws (intervalo ${intervalMs}ms)`,
    );
  });

  server.on("error", (err) => {
    console.error("[ws] No se pudo abrir el servidor:", err);
    global.__telemetryWsHub = undefined;
  });

  const timer = setInterval(() => {
    for (const client of clients) {
      if (client.subscribed) void pushLatest(client);
    }
  }, intervalMs);
  timer.unref?.();

  global.__telemetryWsHub = { started: true, port };
  return { port };
}
