import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../types.js";

/**
 * RapidAPI authentication middleware.
 * RapidAPI acts as the API Gateway and handles rate limiting, billing, and user auth.
 * We just need to verify that requests are actually coming from RapidAPI
 * and not someone bypassing the gateway to hit our Cloudflare Worker directly.
 * 
 * We check the X-RapidAPI-Proxy-Secret header against our environment variable.
 */
export const rapidApiAuth = createMiddleware<AppEnv>(async (c, next) => {
  // RapidAPI automatically forwards these headers
  const proxySecret = c.req.header("X-RapidAPI-Proxy-Secret");
  const rapidApiUser = c.req.header("X-RapidAPI-User");
  const rapidApiSubscription = c.req.header("X-RapidAPI-Subscription");

  // For local development, if no proxy secret is configured in env, allow bypass
  // OR enforce it if strictly testing
  const expectedSecret = c.env?.RAPIDAPI_PROXY_SECRET || process.env.RAPIDAPI_PROXY_SECRET;

  if (expectedSecret && proxySecret !== expectedSecret) {
    return c.json(
      {
        type: "https://landed-cost-api.com/errors/unauthorized",
        title: "Unauthorized request origin",
        status: 401,
        detail: "Requests must come through the RapidAPI gateway.",
        instance: c.req.path,
        request_id: c.get("requestId"),
      },
      401
    );
  }

  // Set them in the context in case we want to log them later
  if (rapidApiUser) c.set("rapidApiUser", rapidApiUser);
  if (rapidApiSubscription) c.set("rapidApiSubscription", rapidApiSubscription);

  await next();
});
