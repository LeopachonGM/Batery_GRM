import fs from "fs";
import net from "net";
import { Client } from "ssh2";
import { MongoClient } from "mongodb";

function loadEnv() {
  for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i < 0) continue;
    const k = t.slice(0, i);
    const v = t.slice(i + 1);
    if (!process.env[k]) process.env[k] = v;
  }
}

loadEnv();

const ssh = new Client();
await new Promise((resolve, reject) => {
  ssh
    .on("ready", resolve)
    .on("error", reject)
    .connect({
      host: process.env.SSH_HOST,
      port: Number(process.env.SSH_PORT || 22),
      username: process.env.SSH_USER,
      password: process.env.SSH_PASSWORD,
      readyTimeout: 20000,
    });
});

const server = net.createServer((socket) => {
  ssh.forwardOut(
    "127.0.0.1",
    0,
    process.env.MONGO_HOST || "127.0.0.1",
    Number(process.env.MONGO_PORT || 27017),
    (err, stream) => {
      if (err) return socket.destroy();
      socket.pipe(stream).pipe(socket);
    },
  );
});

const port = await new Promise((resolve, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", () => resolve(server.address().port));
});

const uri = `mongodb://${encodeURIComponent(process.env.MONGO_USER)}:${encodeURIComponent(process.env.MONGO_PASSWORD)}@127.0.0.1:${port}/?authSource=${process.env.MONGO_AUTH_DB || "admin"}&directConnection=true`;
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const col = client.db("monitoreo_buses").collection("historico_gps");

const statuses = await col
  .aggregate([
    { $group: { _id: "$telemetry_can.charging_status", n: { $sum: 1 } } },
    { $sort: { n: -1 } },
  ])
  .toArray();
console.log("statuses", JSON.stringify(statuses, null, 2));

for (const status of ["CHARGER", "CHARGING", "CHARGED", "NO_CHARGED"]) {
  const n = await col.countDocuments({
    "telemetry_can.charging_status": status,
  });
  console.log(status, n);
}

const sample = await col
  .find({ "telemetry_can.charging_status": "CHARGER" })
  .sort({ timestamp_unix: -1 })
  .limit(2)
  .project({
    device_id: 1,
    timestamp_iso: 1,
    "telemetry_can.charging_status": 1,
    "telemetry_can.soc_percentage": 1,
    "telemetry_can.realtime_power_kW": 1,
    "telemetry_can.total_current_A": 1,
    "telemetry_can.total_voltage_V": 1,
  })
  .toArray();
console.log("CHARGER sample", JSON.stringify(sample, null, 2));

await client.close();
server.close();
ssh.end();
process.exit(0);
