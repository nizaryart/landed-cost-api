import { Hono } from "hono";
import type { AppEnv } from "../types.js";

const healthRoutes = new Hono<AppEnv>();

healthRoutes.get("/health", (c) => {
  return c.json({
    status: "ok",
    version: "v1",
    timestamp: new Date().toISOString(),
  });
});

export { healthRoutes };
