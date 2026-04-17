import { describe, it, expect } from "vitest";
import { get, request } from "./helpers.js";
import { app } from "../../src/app.js";

describe("GET /v1/hs-codes/search", () => {
  it("returns search results for a valid query", async () => {
    const res = await get("/v1/hs-codes/search?q=laptop");
    expect(res.status).toBe(200);
    const body = await res.json() as {
      results: Array<{ code: string; description: string; score: number }>;
      query: string;
      total: number;
      request_id: string;
      meta: { cached: boolean; computation_time_ms: number };
    };
    expect(body.results).toBeInstanceOf(Array);
    expect(body.results.length).toBeGreaterThan(0);
    expect(body.query).toBe("laptop");
    expect(body.total).toBe(body.results.length);
    expect(body.request_id).toBeTruthy();
    expect(body.meta.cached).toBe(false);
  });

  it("returns 401 when no API key provided", async () => {
    const res = await app.fetch(new Request("http://localhost/v1/hs-codes/search?q=laptop"));
    expect(res.status).toBe(401);
  });

  it("returns 400 for query shorter than 2 characters", async () => {
    const res = await get("/v1/hs-codes/search?q=a");
    expect(res.status).toBe(400);
  });

  it("returns 400 when q param is missing", async () => {
    const res = await get("/v1/hs-codes/search");
    expect(res.status).toBe(400);
  });

  it("respects the limit parameter", async () => {
    const res = await get("/v1/hs-codes/search?q=of&limit=3");
    expect(res.status).toBe(200);
    const body = await res.json() as { results: unknown[] };
    expect(body.results.length).toBeLessThanOrEqual(3);
  });

  it("returns empty results for nonsense query", async () => {
    const res = await get("/v1/hs-codes/search?q=xyzzyflurble");
    expect(res.status).toBe(200);
    const body = await res.json() as { results: unknown[]; total: number };
    expect(body.results).toEqual([]);
    expect(body.total).toBe(0);
  });

  it("includes Cache-Control header", async () => {
    const res = await get("/v1/hs-codes/search?q=laptop");
    expect(res.headers.get("Cache-Control")).toContain("max-age=3600");
  });

  it("includes X-Request-Id header", async () => {
    const res = await get("/v1/hs-codes/search?q=laptop");
    expect(res.headers.get("X-Request-Id")).toBeTruthy();
  });
});
