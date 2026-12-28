import { Hono } from "hono";
import packageJson from "../package.json";
import { requireServerIdentity } from "./auth";
import { isValidRollNumber } from "./constants/departments";
import { configureDb } from "./db";
import { isEntityId } from "./db/ids";
import type { ScrapeMessage } from "./env";
import {
  MailConfigError,
  type MailEnv,
  mailSchema,
  sendMail,
} from "./lib/mail";
import { scrapeResult } from "./lib/scrape";
import { SCRAPE_ERRORS, ScrapeError } from "./lib/scrape-error";
import { consumeMessage, createTask, requeueTask, TaskError } from "./tasks";

const app = new Hono<{ Bindings: Env }>();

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
  const outcome = await scrapeResult(rollNo);
  if (outcome.data) return c.json(outcome);
  // A clear status per cause, so the platform can tell a dead college site from a missing result.
  return c.json(
    outcome,
    outcome.code ? SCRAPE_ERRORS[outcome.code].status : 500
  );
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

// Delivers an email the platform already rendered; mail credentials live only on this Worker.
app.post("/api/mail/send", async (c) => {
  const parsed = mailSchema.safeParse(await jsonObject(c.req.raw));
  if (!parsed.success) {
    const message = "Invalid email payload";
    return c.json(
      { data: null, error: message, message, code: "INVALID_MAIL" },
      400
    );
  }
  try {
    const data = await sendMail(c.env as Env & MailEnv, parsed.data);
    return c.json({ data, error: null });
  } catch (err) {
    const configError = err instanceof MailConfigError;
    console.error("[mail] send failed", err);
    const message = configError
      ? err.message
      : `SMTP send failed: ${String(err)}`;
    return c.json(
      {
        data: null,
        error: message,
        message,
        code: configError ? "MAIL_NOT_CONFIGURED" : "MAIL_SEND_FAILED",
      },
      configError ? 503 : 502
    );
  }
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
  const message = "Internal Server Error";
  return c.json({ data: null, error: message, message }, 500);
});

export default {
  fetch: app.fetch,
  async queue(batch: MessageBatch<ScrapeMessage>, env: Env) {
    configureDb(env.DATABASE_URL);
    for (const message of batch.messages) {
      try {
        await consumeMessage(message.body);
        message.ack();
      } catch (err) {
        // Replaying is safe, finished rolls are skipped. A down college site gets a longer pause so
        // an outage leaves rolls queued instead of failing them all.
        const siteDown =
          err instanceof ScrapeError && err.code === "COLLEGE_SITE_DOWN";
        if (!siteDown) console.error("[queue] message failed", err);
        message.retry({ delaySeconds: siteDown ? 300 : 30 });
      }
    }
  },
} satisfies ExportedHandler<Env, ScrapeMessage>;
