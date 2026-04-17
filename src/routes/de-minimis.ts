import { Hono } from "hono";
import type { AppEnv } from "../types.js";
import { getDeMinimis } from "../services/de-minimis.js";
import { DEFAULT_CACHE_TTL_SECONDS } from "../utils/constants.js";

const deMinimisRoutes = new Hono<AppEnv>();

/**
 * GET /v1/de-minimis/:country_code
 * Returns the duty-free import threshold for a given country.
 */
deMinimisRoutes.get("/de-minimis/:country_code", (c) => {
  const start = Date.now();
  const countryCode = c.req.param("country_code");

  if (!countryCode || countryCode.length !== 2) {
    return c.json(
      {
        type: "https://landed-cost-api.com/errors/invalid-country-code",
        title: "Invalid Country Code",
        status: 400,
        detail: "Country code must be a 2-letter ISO 3166-1 alpha-2 code (e.g., US, GB, DE).",
        instance: c.req.path,
        request_id: c.get("requestId"),
      },
      400
    );
  }

  const result = getDeMinimis(countryCode);

  if (!result.ok) {
    return c.json(
      {
        type: "https://landed-cost-api.com/errors/unsupported-country",
        title: "Unsupported Country",
        status: 404,
        detail: result.error.message,
        instance: c.req.path,
        request_id: c.get("requestId"),
      },
      404
    );
  }

  c.header("Cache-Control", `public, max-age=${DEFAULT_CACHE_TTL_SECONDS}`);

  return c.json({
    de_minimis: result.value,
    request_id: c.get("requestId"),
    meta: {
      cached: false,
      computation_time_ms: Date.now() - start,
    },
  });
});

export { deMinimisRoutes };
