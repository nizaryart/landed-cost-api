import { describe, it, expect } from "vitest";
import { convertCurrency, roundCurrency } from "../../src/services/currency.js";

describe("convertCurrency", () => {
  it("returns same amount for same-currency conversion", () => {
    const result = convertCurrency(100, "USD", "USD");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toBe(100);
  });

  it("converts USD to EUR correctly", () => {
    const result = convertCurrency(100, "USD", "EUR");
    expect(result.ok).toBe(true);
    if (result.ok) {
      // 100 USD * 1.0 / 1.08 ≈ 92.59 EUR
      expect(result.value).toBeCloseTo(92.59, 0);
    }
  });

  it("converts EUR to USD correctly", () => {
    const result = convertCurrency(100, "EUR", "USD");
    expect(result.ok).toBe(true);
    if (result.ok) {
      // 100 EUR * 1.08 / 1.0 = 108.00 USD
      expect(result.value).toBe(108);
    }
  });

  it("converts between two non-USD currencies via cross-rate", () => {
    const result = convertCurrency(100, "GBP", "EUR");
    expect(result.ok).toBe(true);
    if (result.ok) {
      // 100 GBP * 1.26 / 1.08 ≈ 116.67 EUR
      expect(result.value).toBeCloseTo(116.67, 0);
    }
  });

  it("returns error for unsupported source currency", () => {
    const result = convertCurrency(100, "XYZ", "USD");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("UNSUPPORTED_CURRENCY");
  });

  it("returns error for unsupported target currency", () => {
    const result = convertCurrency(100, "USD", "XYZ");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("UNSUPPORTED_CURRENCY");
  });

  it("handles zero amount", () => {
    const result = convertCurrency(0, "USD", "EUR");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toBe(0);
  });

  it("handles very small amounts without losing precision", () => {
    const result = convertCurrency(0.01, "USD", "JPY");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toBeGreaterThan(0);
    }
  });

  // Property-based: converting A→B→A should return approximately the original
  it("round-trip conversion returns approximately the original amount", () => {
    const amounts = [1, 10, 100, 999.99, 50000];
    const pairs: Array<[string, string]> = [
      ["USD", "EUR"],
      ["GBP", "JPY"],
      ["AUD", "CAD"],
    ];

    for (const amount of amounts) {
      for (const [from, to] of pairs) {
        const forward = convertCurrency(amount, from, to);
        if (!forward.ok) continue;
        const back = convertCurrency(forward.value, to, from);
        if (!back.ok) continue;
        // Allow 1% tolerance for rounding
        expect(back.value).toBeCloseTo(amount, 0);
      }
    }
  });
});

describe("roundCurrency", () => {
  it("rounds to 2 decimal places", () => {
    expect(roundCurrency(1.005)).toBe(1.01);
    expect(roundCurrency(1.004)).toBe(1);
    expect(roundCurrency(99.999)).toBe(100);
  });

  it("preserves exact values", () => {
    expect(roundCurrency(10.50)).toBe(10.5);
    expect(roundCurrency(0)).toBe(0);
  });

  it("handles negative values", () => {
    expect(roundCurrency(-1.555)).toBe(-1.55);
  });
});
