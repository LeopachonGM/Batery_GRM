import fs from "fs";
import path from "path";
import net from "net";
import { Client as SshClient } from "ssh2";
import { MongoClient } from "mongodb";

function loadEnv() {
  const file = path.join(process.cwd(), ".env.local");
  const text = fs.readFileSync(file, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx < 0) continue;
    const key = trimmed.slice(0, idx);
    const value = trimmed.slice(idx + 1);
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnv();

async function main() {
  const ssh = new SshClient();

  console.log("Conectando SSH a", process.env.SSH_HOST);
  await new Promise((resolve, reject) => {
    ssh
      .on("ready", () => resolve())
      .on("error", reject)
      .connect({
        host: process.env.SSH_HOST,
        port: Number(process.env.SSH_PORT || 22),
        username: process.env.SSH_USER,
        password: process.env.SSH_PASSWORD,
        readyTimeout: 20000,
      });
  });
  console.log("SSH OK");

  const server = net.createServer((socket) => {
    ssh.forwardOut(
      "127.0.0.1",
      0,
      process.env.MONGO_HOST || "127.0.0.1",
      Number(process.env.MONGO_PORT || 27017),
      (err, stream) => {
        if (err) {
          socket.destroy();
          return;
        }
        socket.pipe(stream).pipe(socket);
      },
    );
  });

  const localPort = await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      resolve(server.address().port);
    });
  });
  console.log("Túnel local :" + localPort);

  const user = encodeURIComponent(process.env.MONGO_USER);
  const pass = encodeURIComponent(process.env.MONGO_PASSWORD);
  const authDb = process.env.MONGO_AUTH_DB || "admin";
  const uri = `mongodb://${user}:${pass}@127.0.0.1:${localPort}/?authSource=${authDb}&directConnection=true`;

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 20000 });
  await client.connect();
  console.log("Mongo OK");

  const db = client.db(process.env.MONGO_DB || "monitoreo_buses");
  const col = db.collection(process.env.MONGO_COLLECTION || "historico_gps");
  const count = await col.estimatedDocumentCount();
  const devices = await col.distinct("device_id");
  const sample = await col.find({}).sort({ timestamp_unix: -1 }).limit(1).toArray();

  console.log("Documentos (est.):", count);
  console.log("Devices:", devices);
  console.log(
    "Último sample device:",
    sample[0]?.device_id,
    "SOC:",
    sample[0]?.telemetry_can?.soc_percentage,
    "V:",
    sample[0]?.telemetry_can?.total_voltage_V,
  );

  await client.close();
  server.close();
  ssh.end();
  process.exit(0);
}

main().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
