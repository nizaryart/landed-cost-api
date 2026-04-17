import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../types.js";

/**
 * Global error handler.
 * Catches all uncaught errors and formats them as RFC 7807
 * Problem Details JSON. Stack traces are logged internally
 * with the request ID but never exposed to the client.
 */
export const errorHandler = createMiddleware<AppEnv>(async (c, next) => {
  try {
    await next();
  } catch (error) {
    const requestId = c.get("requestId") ?? "unknown";

    // Log full error internally — keyed to request ID for correlation
    console.error(`[${requestId}] Unhandled error:`, error);

    const status = error instanceof HttpError ? error.status : 500;
    const title = error instanceof HttpError ? error.title : "Internal Server Error";
    const detail =
      error instanceof HttpError
        ? error.message
        : "An unexpected error occurred. Contact support with your request ID.";

    return c.json(
      {
        type: `https://landed-cost-api.com/errors/${slugify(title)}`,
        title,
        status,
        detail,
        instance: c.req.path,
        request_id: requestId,
      },
      status as 400
    );
  }
});

function slugify(text: string): string {
  return text.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

/**
 * Throwable HTTP error for use in middleware / route handlers.
 * Service-layer code should use Result<T, E> instead.
 */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly title: string,
    message: string
  ) {
    super(message);
    this.name = "HttpError";
  }
}
