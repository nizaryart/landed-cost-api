import { Hono } from "hono";
import { cors } from "hono/cors";
import { requestId } from "./middleware/request-id.js";
import { rapidApiAuth } from "./middleware/auth.js";
import { errorHandler } from "./middleware/error-handler.js";
import { landedCostRoutes } from "./routes/landed-cost.js";
import { hsCodeRoutes } from "./routes/hs-codes.js";
import { deMinimisRoutes } from "./routes/de-minimis.js";
import { healthRoutes } from "./routes/health.js";
import type { AppEnv } from "./types.js";

const app = new Hono<AppEnv>();

// Global middleware — order matters
app.use("*", cors());
app.use("*", requestId);
app.use("*", errorHandler);

// Health check — no auth required
app.route("/", healthRoutes);

// RapidAPI Auth on all /v1 routes
app.use("/v1/*", rapidApiAuth);

// Routes
app.route("/v1", landedCostRoutes);
app.route("/v1", hsCodeRoutes);
app.route("/v1", deMinimisRoutes);

export { app };
