import { createMiddleware } from "hono/factory";
import { v7 as uuidv7 } from "uuid";
import type { AppEnv } from "../types.js";

/**
 * Generates a UUIDv7 for every request and attaches it as:
 * - `X-Request-Id` response header
 * - `requestId` in Hono context (for logging / error responses)
 *
 * UUIDv7 is time-sortable, making log correlation trivial.
 */
export const requestId = createMiddleware<AppEnv>(async (c, next) => {
  const id = uuidv7();
  c.set("requestId", id);
  c.header("X-Request-Id", id);
  await next();
});
