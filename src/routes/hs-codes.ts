import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import type { Context } from "hono";
import type { AppEnv } from "../types.js";
import { searchHsCodes } from "../services/hs-search.js";
import { HsCodeSearchQuerySchema } from "../schemas/hs-codes.js";
import { DEFAULT_CACHE_TTL_SECONDS } from "../utils/constants.js";

const hsCodeRoutes = new Hono<AppEnv>();

/**
 * GET /v1/hs-codes/search?q=ceramic+mug&limit=10
 * Fuzzy-searches HS codes by product description or partial code.
 */
hsCodeRoutes.get(
  "/hs-codes/search",
  zValidator("query", HsCodeSearchQuerySchema, (result, c) => {
    if (!result.success) {
      // Cast to typed context — zValidator callback strips generic env
      const ctx = c as unknown as Context<AppEnv>;
      return ctx.json(
        {
          type: "https://landed-cost-api.com/errors/validation-error",
          title: "Validation Error",
          status: 400,
          detail: "Invalid query parameters.",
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
  (c) => {
    const start = Date.now();
    const { q, limit } = c.req.valid("query");

    const result = searchHsCodes(q, limit ?? 10);
    if (!result.ok) {
      return c.json(
        {
          type: "https://landed-cost-api.com/errors/search-error",
          title: "Search Error",
          status: 500,
          detail: result.error.message,
          instance: c.req.path,
          request_id: c.get("requestId"),
        },
        500
      );
    }

    c.header("Cache-Control", `public, max-age=${DEFAULT_CACHE_TTL_SECONDS}`);

    return c.json({
      results: result.value,
      query: q,
      total: result.value.length,
      request_id: c.get("requestId"),
      meta: {
        cached: false,
        computation_time_ms: Date.now() - start,
      },
    });
  }
);

export { hsCodeRoutes };
