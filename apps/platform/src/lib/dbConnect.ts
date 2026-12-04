import { getRequest } from "@tanstack/react-start/server";
import { onWorkers } from "~/lib/runtime";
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
let sharedConnection: Connection | null = null;

function currentRequest(): Request | null {
  // On Node one shared connection serves every request; only Workers needs one per request.
  if (!onWorkers) return null;
  try {
    return getRequest();
  } catch {
    return null;
  }
}

/**
 * Decision (architecture): one shared connection on Node; one per request on Workers, which
 * cannot use a socket another request opened (a handshake per request until a DO gateway).
 */
function connection(dbName = defaultDb): Connection {
  const request = currentRequest();
  const cached = request ? byRequest.get(request) : sharedConnection;
  if (cached) return cached;
  mongoose.set("strictQuery", false);
  const conn = mongoose.createConnection(requireMongoUri(), {
    ...mongoOptions,
    dbName,
  });
  for (const [name, schema] of schemas) conn.model(name, schema);
  if (request) byRequest.set(request, conn);
  else sharedConnection = conn;
  return conn;
}

/**
 * Drop-in for `mongoose.model`: the returned model forwards every call to the
 * same-named model on the current request's connection.
 */
export const defineModel = ((name: string, schema: Schema) => {
  schemas.set(name, schema);
  // Model modules load lazily with their routes, often after the connection opened, so register on first use.
  const resolve = () => {
    const conn = connection();
    return conn.models[name] ?? conn.model(name, schema);
  };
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
