import { getRequest } from "@tanstack/react-start/server";
import mongoose, {
  type ClientSession,
  type Connection,
  type ConnectOptions,
  type Mongoose,
  type Schema,
} from "mongoose";

// Checked on connect, not on import, so modules that merely reference the DB load without a URI.
function requireMongoUri(): string {
  const uri = process.env.MONGODB_URI;
  if (!uri)
    throw new Error("Please define the MONGODB_URI environment variable");
  return uri;
}

const defaultDb =
  process.env.NODE_ENV === "production" ? "production" : "testing";

const mongoOptions: ConnectOptions = {
  retryWrites: true,
  w: "majority",
  appName: "nith",
  maxPoolSize: 1,
};

const schemas = new Map<string, Schema>();
const byRequest = new WeakMap<Request, Connection>();
let scriptConnection: Connection | null = null;

function currentRequest(): Request | null {
  try {
    return getRequest();
  } catch {
    return null;
  }
}

/**
 * Decision (architecture): one connection per request; Workers cannot use a socket another
 * request opened. Costs a handshake per request until the planned Durable Object gateway.
 */
function connection(dbName = defaultDb): Connection {
  const request = currentRequest();
  const cached = request ? byRequest.get(request) : scriptConnection;
  if (cached) return cached;
  mongoose.set("strictQuery", false);
  const conn = mongoose.createConnection(requireMongoUri(), {
    ...mongoOptions,
    dbName,
  });
  for (const [name, schema] of schemas) conn.model(name, schema);
  if (request) byRequest.set(request, conn);
  else scriptConnection = conn;
  return conn;
}

/**
 * Drop-in for `mongoose.model`: the returned model forwards every call to the
 * same-named model on the current request's connection.
 */
export const defineModel = ((name: string, schema: Schema) => {
  schemas.set(name, schema);
  const resolve = () => connection().model(name);
  return new Proxy(function ModelProxy() {}, {
    get(_, prop) {
      const model = resolve();
      const value = Reflect.get(model, prop, model);
      return typeof value === "function" ? value.bind(model) : value;
    },
    construct(_, args) {
      const Model = resolve();
      return new Model(...args);
    },
  });
}) as unknown as DefineModel;

// The old `mongoose.models.X || mongoose.model<T>(...)` expressions collapsed to this type.
type DefineModel = <_T = unknown>(
  name: string,
  schema: Schema
) => (typeof mongoose.models)[string];

/** Opens (or reuses) this request's connection; `dbName` only applies to the first call. */
async function dbConnect(dbName: string = defaultDb): Promise<Mongoose> {
  await connection(dbName).asPromise();
  return mongoose;
}

export async function startMongoSession(): Promise<ClientSession> {
  return (await connection().asPromise()).startSession();
}

export async function getMongoClient(dbName: string = defaultDb) {
  const conn = await connection(dbName).asPromise();
  return { client: conn.getClient(), db: conn.getClient().db(dbName) };
}

export default dbConnect;
