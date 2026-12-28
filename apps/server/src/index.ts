import { Hono } from "hono";
import packageJson from "../package.json";
import { requireServerIdentity } from "./auth";
import { isValidRollNumber } from "./constants/departments";
import { configureDb } from "./db";
import { isEntityId } from "./db/ids";
import type { Bindings, ScrapeMessage } from "./env";
import { scrapeResult } from "./lib/scrape";
import { consumeMessage, createTask, requeueTask, TaskError } from "./tasks";

const app = new Hono<{ Bindings: Bindings }>();

app.get("/", (c) =>
  c.json({
    version: packageJson.version,
    message: "College Ecosystem result scraper",
    data: null,
  })
);

app.use("/api/*", requireServerIdentity);
app.use("/api/*", async (c, next) => {
  configureDb(c.env.DATABASE_URL);
  await next();
});

app.post("/api/results/:rollNo/scrape", async (c) => {
  const rollNo = c.req.param("rollNo");
  if (!isValidRollNumber(rollNo)) {
    return c.json(
      { message: "Invalid roll number", error: true, data: null },
      400
    );
  }
  return c.json(await scrapeResult(rollNo));
});

// Task state is read, stopped and deleted by the platform straight from Postgres; only queueing lives here.
/** The JSON body as a plain object; `null`, arrays and invalid JSON read as empty. */
async function jsonObject(req: Request): Promise<Record<string, unknown>> {
  const body: unknown = await req.json().catch(() => null);
  return body && typeof body === "object" && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : {};
}

app.post("/api/results/tasks", async (c) => {
  const body = await jsonObject(c.req.raw);
  return c.json({ data: await createTask(c.env, body.list_type), error: null });
});

app.post("/api/results/tasks/:id/requeue", async (c) => {
  const id = c.req.param("id");
  if (!isEntityId(id)) throw new TaskError("Invalid task id");
  const body = await jsonObject(c.req.raw);
  return c.json({ data: await requeueTask(c.env, id, body.mode), error: null });
});

app.notFound((c) =>
  c.json({ message: "Not Found", error: true, data: null }, 404)
);

app.onError((err, c) => {
  // `message` too: the platform's fetch client surfaces it from non-2xx bodies.
  if (err instanceof TaskError) {
    return c.json(
      { data: null, error: err.message, message: err.message },
      err.status
    );
  }
  console.error("[server] unhandled", err);
  const message = "Something went wrong";
  return c.json({ data: null, error: message, message }, 500);
});

export default {
  fetch: app.fetch,
  async queue(batch: MessageBatch<ScrapeMessage>, env: Bindings) {
    configureDb(env.DATABASE_URL);
    for (const message of batch.messages) {
      try {
        await consumeMessage(message.body);
        message.ack();
      } catch (err) {
        // Database or network trouble: replaying is safe, finished rolls are skipped.
        console.error("[queue] message failed", err);
        message.retry({ delaySeconds: 30 });
      }
    }
  },
} satisfies ExportedHandler<Bindings, ScrapeMessage>;
