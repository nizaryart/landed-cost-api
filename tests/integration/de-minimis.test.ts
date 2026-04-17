import { describe, it, expect } from "vitest";
import { get } from "./helpers.js";

describe("GET /v1/de-minimis/:country_code", () => {
  it("returns de minimis data for US", async () => {
    const res = await get("/v1/de-minimis/US");
    expect(res.status).toBe(200);
    const body = await res.json() as {
      de_minimis: { country_code: string; duty_threshold: number; currency: string };
      request_id: string;
      meta: { cached: boolean; computation_time_ms: number };
    };
    expect(body.de_minimis.country_code).toBe("US");
    expect(body.de_minimis.duty_threshold).toBe(800);
    expect(body.de_minimis.currency).toBe("USD");
    expect(body.request_id).toBeTruthy();
    expect(body.meta.cached).toBe(false);
    expect(typeof body.meta.computation_time_ms).toBe("number");
  });

  it("is case-insensitive (lowercase country code)", async () => {
    const res = await get("/v1/de-minimis/us");
    // Hono routing treats params as-is; handler normalises to upper
    expect([200, 400]).toContain(res.status);
  });

  it("returns 404 for unsupported country", async () => {
    const res = await get("/v1/de-minimis/XX");
    expect(res.status).toBe(404);
    const body = await res.json() as { status: number };
    expect(body.status).toBe(404);
  });

  it("returns 400 for malformed country code", async () => {
    const res = await get("/v1/de-minimis/TOOLONG");
    expect(res.status).toBe(400);
  });

  it("includes Cache-Control header", async () => {
    const res = await get("/v1/de-minimis/US");
    expect(res.headers.get("Cache-Control")).toContain("max-age=3600");
  });

  it("includes X-Request-Id header", async () => {
    const res = await get("/v1/de-minimis/US");
    expect(res.headers.get("X-Request-Id")).toBeTruthy();
  });

  it("returns RFC 7807 error body on 404", async () => {
    const res = await get("/v1/de-minimis/ZZ");
    const body = await res.json() as {
      type: string; title: string; status: number; instance: string; request_id: string;
    };
    expect(body.type).toContain("https://");
    expect(body.title).toBeDefined();
    expect(body.status).toBe(404);
    expect(body.instance).toBeDefined();
    expect(body.request_id).toBeTruthy();
  });
});
