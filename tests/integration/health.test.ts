import { describe, it, expect } from "vitest";
import { request } from "./helpers.js";

describe("GET /health", () => {
  it("returns 200 with status ok (no auth required)", async () => {
    const res = await request("GET", "/health");
    expect(res.status).toBe(200);
    const body = await res.json() as { status: string; version: string; timestamp: string };
    expect(body.status).toBe("ok");
    expect(body.version).toBe("v1");
    expect(body.timestamp).toBeDefined();
  });

  it("includes X-Request-Id header", async () => {
    const res = await request("GET", "/health");
    expect(res.headers.get("X-Request-Id")).toBeTruthy();
  });

  it("returns JSON content type", async () => {
    const res = await request("GET", "/health");
    expect(res.headers.get("Content-Type")).toContain("application/json");
  });
});
