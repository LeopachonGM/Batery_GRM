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
  ssh.on("ready", resolve).on("error", reject).connect({
    host: process.env.SSH_HOST,
    port: Number(process.env.SSH_PORT || 22),
    username: process.env.SSH_USER,
    password: process.env.SSH_PASSWORD,
    readyTimeout: 20000,
  });
});

const server = net.createServer((socket) => {
  ssh.forwardOut("127.0.0.1", 0, "127.0.0.1", 27017, (err, stream) => {
    if (err) return socket.destroy();
    socket.pipe(stream).pipe(socket);
  });
});
const port = await new Promise((resolve, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", () => resolve(server.address().port));
});

const uri = `mongodb://${encodeURIComponent(process.env.MONGO_USER)}:${encodeURIComponent(process.env.MONGO_PASSWORD)}@127.0.0.1:${port}/?authSource=admin&directConnection=true`;
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const col = client.db("monitoreo_buses").collection("historico_gps");

const valid = await col.countDocuments({
  "location.latitude": { $ne: 0 },
  "location.longitude": { $ne: 0 },
});
const sample = await col
  .find({
    "location.latitude": { $ne: 0 },
    "location.longitude": { $ne: 0 },
  })
  .sort({ timestamp_unix: -1 })
  .limit(3)
  .project({ device_id: 1, timestamp_iso: 1, location: 1 })
  .toArray();

const byDevice = await col
  .aggregate([
    {
      $match: {
        "location.latitude": { $ne: 0 },
        "location.longitude": { $ne: 0 },
      },
    },
    { $group: { _id: "$device_id", n: { $sum: 1 } } },
    { $sort: { n: -1 } },
  ])
  .toArray();

console.log({ valid, byDevice, sample });
await client.close();
server.close();
ssh.end();
process.exit(0);
