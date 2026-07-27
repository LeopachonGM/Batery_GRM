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
