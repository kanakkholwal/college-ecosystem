import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { config } from "../config";
import * as schema from "./schema";

// Pool (not neon-http) so lease updates and item writes can share a transaction.
export const db = drizzle({
  client: new Pool({ connectionString: config.DATABASE_URL }),
  casing: "snake_case",
  schema,
});
