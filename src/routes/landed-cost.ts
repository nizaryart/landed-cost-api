import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import type { Context } from "hono";
import type { AppEnv } from "../types.js";
import { calculateLandedCost } from "../services/landed-cost.js";
import { LandedCostInputSchema } from "../schemas/landed-cost.js";
import { buildCacheKey } from "../utils/cache-key.js";
import { IDEMPOTENCY_TTL_SECONDS } from "../utils/constants.js";

const landedCostRoutes = new Hono<AppEnv>();

/**
 * In-memory idempotency store.
 * Key: hashed Idempotency-Key → cached response + expiry timestamp.
 * Production: replace with Upstash Redis SETEX.
 */
interface CachedResponse {
  body: unknown;
  expiresAt: number;
}
const idempotencyStore = new Map<string, CachedResponse>();

/**
 * POST /v1/landed-cost
 *
 * Calculates the total landed cost (duties + taxes + fees) for a
 * cross-border shipment.
 *
 * Supports optional Idempotency-Key header: response is cached 24h
 * and replayed on repeat requests with the same key.
 */
landedCostRoutes.post(
  "/landed-cost",
  zValidator("json", LandedCostInputSchema, (result, c) => {
    if (!result.success) {
      const ctx = c as unknown as Context<AppEnv>;
      return ctx.json(
        {
          type: "https://landed-cost-api.com/errors/validation-error",
          title: "Validation Error",
          status: 400,
          detail: "One or more fields are invalid. See 'errors' for details.",
          errors: result.error.issues.map((i) => ({
            field: i.path.join("."),
            message: i.message,
          })),
          instance: c.req.path,
          request_id: ctx.get("requestId"),
        },
        400
      );
    }
  }),
  async (c) => {
    const start = Date.now();
    const input = c.req.valid("json");

    // --- Idempotency check ---
    const idempotencyKey = c.req.header("Idempotency-Key");
    if (idempotencyKey) {
      const cacheKey = await buildCacheKey("idempotency", { key: idempotencyKey });
      const cached = idempotencyStore.get(cacheKey);
      if (cached && Date.now() < cached.expiresAt) {
        c.header("X-Idempotency-Replayed", "true");
        return c.json(
          {
            ...(cached.body as Record<string, unknown>),
            meta: {
              cached: true,
              computation_time_ms: 0,
            },
          },
          200
        );
      }
    }

    // --- Calculation ---
    const result = await calculateLandedCost(input);

    if (!result.ok) {
      const statusCode = result.error.code === "UNSUPPORTED_DESTINATION" ? 422 : 400;
      return c.json(
        {
          type: `https://landed-cost-api.com/errors/${result.error.code.toLowerCase().replace(/_/g, "-")}`,
          title: result.error.code.replace(/_/g, " "),
          status: statusCode,
          detail: result.error.message,
          instance: c.req.path,
          request_id: c.get("requestId"),
        },
        statusCode as 422
      );
    }

    const responseBody = {
      breakdown: result.value,
      request_id: c.get("requestId"),
      meta: {
        cached: false,
        computation_time_ms: Date.now() - start,
      },
    };

    // --- Store idempotency result ---
    if (idempotencyKey) {
      const cacheKey = await buildCacheKey("idempotency", { key: idempotencyKey });
      idempotencyStore.set(cacheKey, {
        body: { breakdown: result.value, request_id: c.get("requestId") },
        expiresAt: Date.now() + IDEMPOTENCY_TTL_SECONDS * 1000,
      });
    }

    return c.json(responseBody, 200);
  }
);

export { landedCostRoutes };
