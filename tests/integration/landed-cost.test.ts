import { describe, it, expect, beforeEach } from "vitest";
import { post } from "./helpers.js";

const validBody = {
  origin_country: "CN",
  destination_country: "US",
  hs_code: "6109.10",
  declared_value: 50,
  currency: "USD",
  shipping_cost: 10,
  insurance_cost: 0,
};

describe("POST /v1/landed-cost", () => {
  it("returns a full breakdown for a valid request", async () => {
    const res = await post("/v1/landed-cost", validBody);
    expect(res.status).toBe(200);
    const body = await res.json() as {
      breakdown: {
        cif_value: number;
        duty_rate: number;
        duty_amount: number;
        tax_name: string;
        tax_amount: number;
        total_landed_cost: number;
        de_minimis_applied: boolean;
      };
      request_id: string;
      meta: { cached: boolean; computation_time_ms: number };
    };
    expect(body.breakdown.cif_value).toBe(60);
    expect(body.breakdown.de_minimis_applied).toBe(true); // $60 < US $800
    expect(body.breakdown.duty_amount).toBe(0);
    expect(body.breakdown.total_landed_cost).toBe(60);
    expect(body.request_id).toBeTruthy();
    expect(body.meta.cached).toBe(false);
    expect(typeof body.meta.computation_time_ms).toBe("number");
  });

  it("includes X-Request-Id response header", async () => {
    const res = await post("/v1/landed-cost", validBody);
    expect(res.headers.get("X-Request-Id")).toBeTruthy();
  });

  it("returns 401 when X-RapidAPI-Proxy-Secret header is invalid (simulating missing API Key auth)", async () => {
    const { app } = await import("../../src/app.js");
    const res = await app.fetch(
      new Request("http://localhost/v1/landed-cost", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-RapidAPI-Proxy-Secret": "invalid_secret" },
        body: JSON.stringify(validBody),
      })
    );
    expect(res.status).toBe(401);
  });

  it("returns 400 with RFC 7807 body for missing required fields", async () => {
    const res = await post("/v1/landed-cost", { declared_value: 100 });
    expect(res.status).toBe(400);
    const body = await res.json() as {
      type: string; title: string; status: number; instance: string;
      request_id: string; errors: Array<{ field: string; message: string }>;
    };
    expect(body.type).toMatch(/^https:\/\//);
    expect(body.status).toBe(400);
    expect(body.instance).toBe("/v1/landed-cost");
    expect(body.request_id).toBeTruthy();
    expect(body.errors).toBeInstanceOf(Array);
    expect(body.errors.length).toBeGreaterThan(0);
  });

  it("returns 400 for invalid hs_code format", async () => {
    const res = await post("/v1/landed-cost", {
      ...validBody,
      hs_code: "999999",
    });
    expect(res.status).toBe(400);
  });

  it("returns 400 for negative declared_value", async () => {
    const res = await post("/v1/landed-cost", {
      ...validBody,
      declared_value: -10,
    });
    expect(res.status).toBe(400);
  });

  it("returns 422 for unsupported destination country", async () => {
    const res = await post("/v1/landed-cost", {
      ...validBody,
      destination_country: "XX",
    });
    expect(res.status).toBe(422);
  });

  it("applies duty when value exceeds US de minimis ($800)", async () => {
    const res = await post("/v1/landed-cost", {
      ...validBody,
      declared_value: 1000,
      shipping_cost: 50,
    });
    expect(res.status).toBe(200);
    const body = await res.json() as {
      breakdown: { de_minimis_applied: boolean; duty_amount: number };
    };
    expect(body.breakdown.de_minimis_applied).toBe(false);
    expect(body.breakdown.duty_amount).toBeGreaterThan(0);
  });

  it("handles idempotency key — replays response on repeat request", async () => {
    const idKey = `idem-test-${Date.now()}`;
    const res1 = await post("/v1/landed-cost", validBody, undefined, { "Idempotency-Key": idKey });
    const res2 = await post("/v1/landed-cost", validBody, undefined, { "Idempotency-Key": idKey });

    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    expect(res2.headers.get("X-Idempotency-Replayed")).toBe("true");

    const body1 = await res1.json() as { breakdown: { total_landed_cost: number } };
    const body2 = await res2.json() as { breakdown: { total_landed_cost: number } };
    expect(body1.breakdown.total_landed_cost).toBe(body2.breakdown.total_landed_cost);
  });

});
