import { describe, it, expect } from "vitest";
import { request, get } from "./helpers.js";

describe("RapidAPI authentication", () => {
  it("allows bypass locally if no expecting secret is set", async () => {
    // Delete expected secret from env
    const original = process.env.RAPIDAPI_PROXY_SECRET;
    delete process.env.RAPIDAPI_PROXY_SECRET;

    const res = await request("GET", "/v1/de-minimis/US");
    expect(res.status).toBe(200);

    // restore
    process.env.RAPIDAPI_PROXY_SECRET = original;
  });

  it("returns 401 when X-RapidAPI-Proxy-Secret header is invalid or missing if expected secret is set", async () => {
    const res = await request("GET", "/v1/de-minimis/US", {
      headers: { "X-RapidAPI-Proxy-Secret": "invalid_secret" },
    });
    expect(res.status).toBe(401);
    const body = await res.json() as {
      type: string; title: string; status: number; detail: string
    };
    expect(body.status).toBe(401);
    expect(body.title).toBe("Unauthorized request origin");
    expect(body.type).toContain("unauthorized");
  });

  it("accepts a valid proxy secret", async () => {
    const res = await get("/v1/de-minimis/US"); // get helper adds proxy secret
    expect(res.status).toBe(200);
  });

  it("401 response includes request_id", async () => {
    const res = await request("GET", "/v1/de-minimis/US"); // Missing valid secret
    const body = await res.json() as { request_id: string };
    expect(body.request_id).toBeTruthy();
  });
});
