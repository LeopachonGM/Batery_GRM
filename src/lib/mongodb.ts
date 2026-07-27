import net, { type AddressInfo, type Server } from "net";
import { Client as SshClient } from "ssh2";
import { MongoClient, type Db, type Collection, type Document } from "mongodb";

type TunnelState = {
  ssh: SshClient;
  server: Server;
  localPort: number;
};

declare global {
  // eslint-disable-next-line no-var
  var __mongoTunnel: TunnelState | undefined;
  // eslint-disable-next-line no-var
  var __mongoClient: MongoClient | undefined;
  // eslint-disable-next-line no-var
  var __mongoPromise: Promise<MongoClient> | undefined;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env var: ${name}`);
  return value;
}

export async function resetMongoConnection(): Promise<void> {
  const client = global.__mongoClient;
  const tunnel = global.__mongoTunnel;
  global.__mongoClient = undefined;
  global.__mongoPromise = undefined;
  global.__mongoTunnel = undefined;

  try {
    await client?.close(true);
  } catch {
    /* ignore */
  }
  try {
    tunnel?.server.close();
  } catch {
    /* ignore */
  }
  try {
    tunnel?.ssh.end();
  } catch {
    /* ignore */
  }
}

async function openSshTunnel(): Promise<TunnelState> {
  if (global.__mongoTunnel) return global.__mongoTunnel;

  const ssh = new SshClient();

  await new Promise<void>((resolve, reject) => {
    ssh
      .on("ready", () => resolve())
      .on("error", reject)
      .connect({
        host: requireEnv("SSH_HOST"),
        port: Number(process.env.SSH_PORT || 22),
        username: requireEnv("SSH_USER"),
        password: requireEnv("SSH_PASSWORD"),
        readyTimeout: 20000,
        keepaliveInterval: 15000,
      });
  });

  ssh.on("close", () => {
    void resetMongoConnection();
  });
  ssh.on("end", () => {
    void resetMongoConnection();
  });

  const remoteHost = process.env.MONGO_HOST || "127.0.0.1";
  const remotePort = Number(process.env.MONGO_PORT || 27017);

  const server = net.createServer((socket) => {
    if (!ssh) {
      socket.destroy();
      return;
    }
    try {
      ssh.forwardOut(
        "127.0.0.1",
        0,
        remoteHost,
        remotePort,
        (err, stream) => {
          if (err) {
            socket.destroy();
            return;
          }
          socket.pipe(stream).pipe(socket);
        },
      );
    } catch {
      socket.destroy();
    }
  });

  const localPort = await new Promise<number>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address() as AddressInfo;
      resolve(addr.port);
    });
  });

  global.__mongoTunnel = { ssh, server, localPort };
  return global.__mongoTunnel;
}

async function connectMongo(): Promise<MongoClient> {
  const tunnel = await openSshTunnel();
  const user = encodeURIComponent(requireEnv("MONGO_USER"));
  const pass = encodeURIComponent(requireEnv("MONGO_PASSWORD"));
  const authDb = process.env.MONGO_AUTH_DB || "admin";

  const uri = `mongodb://${user}:${pass}@127.0.0.1:${tunnel.localPort}/?authSource=${authDb}&directConnection=true`;

  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 15000,
    connectTimeoutMS: 15000,
  });

  await client.connect();
  await client.db("admin").command({ ping: 1 });
  return client;
}

export async function getMongoClient(): Promise<MongoClient> {
  if (global.__mongoClient) {
    try {
      await global.__mongoClient.db("admin").command({ ping: 1 });
      return global.__mongoClient;
    } catch {
      await resetMongoConnection();
    }
  }

  if (global.__mongoPromise) return global.__mongoPromise;

  global.__mongoPromise = (async () => {
    const client = await connectMongo();
    global.__mongoClient = client;
    return client;
  })();

  try {
    return await global.__mongoPromise;
  } catch (error) {
    global.__mongoPromise = undefined;
    await resetMongoConnection();
    throw error;
  }
}

export async function getDb(): Promise<Db> {
  const client = await getMongoClient();
  return client.db(process.env.MONGO_DB || "monitoreo_buses");
}

export async function getCollection<T extends Document = Document>(): Promise<
  Collection<T>
> {
  const db = await getDb();
  return db.collection<T>(process.env.MONGO_COLLECTION || "historico_gps");
}
