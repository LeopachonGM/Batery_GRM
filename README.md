# SentinelHV

Dashboard de monitoreo de baterías de alto voltaje para buses eléctricos.

## Stack

- **Next.js** (App Router) + TypeScript + Tailwind
- **MongoDB** vía túnel **SSH** (`ssh2`)
- Gráficas con **Recharts**

## Conexión

Credenciales en `.env.local` (no se versionan):

| Variable | Uso |
|----------|-----|
| `SSH_*` | Túnel a `10.0.22.79` |
| `MONGO_*` | Auth a Mongo en `localhost:27017` remoto |
| `MONGO_DB` | `monitoreo_buses` |
| `MONGO_COLLECTION` | `historico_gps` |

## Arranque

```bash
npm install
npm run dev
```

Abrir [http://localhost:3000](http://localhost:3000).

## API

- `GET /api/devices` — dispositivos únicos
- `GET /api/telemetry/latest` — última lectura por dispositivo
- `GET /api/telemetry/history?device_id=...&limit=100` — serie temporal

## WebSocket (telemetría en vivo)

Con `npm run dev` / `npm start` arranca un hub WS en el puerto `WS_PORT` (default **3001**).

| Variable | Default | Uso |
|----------|---------|-----|
| `WS_PORT` | `3001` | Puerto del servidor WS |
| `WS_INTERVAL_MS` | `3000` | Intervalo de push a suscriptores |
| `WS_ENABLED` | `1` | `0` para desactivar el hub |

### Conectar

```
ws://localhost:3001/ws
ws://localhost:3001/ws?subscribe=latest
ws://localhost:3001/ws?subscribe=latest&device_id=BUS-01
```

Detrás de HTTPS/nginx usa `wss://tu-dominio/...` con proxy al puerto WS.

### Protocolo (JSON)

Cliente → servidor:

```json
{ "action": "subscribe", "device_id": null }
{ "action": "unsubscribe" }
{ "action": "ping" }
```

Servidor → cliente (mismo shape que `GET /api/telemetry/latest`):

```json
{
  "type": "telemetry.latest",
  "ok": true,
  "count": 2,
  "date": null,
  "device_id": null,
  "data": [ /* GpsDocument[] */ ],
  "fetched_at": "2026-07-28T20:00:00.000Z"
}
```

Cliente de prueba:

```bash
npm run ws:example
npm run ws:example -- BUS-01
```
