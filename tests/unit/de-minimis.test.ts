import { describe, it, expect } from "vitest";
import { getDeMinimis, listDeMinimisCountries } from "../../src/services/de-minimis.js";

describe("getDeMinimis", () => {
  it("returns US de minimis data correctly", () => {
    const result = getDeMinimis("US");
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.country_code).toBe("US");
    expect(result.value.duty_threshold).toBe(800);
    expect(result.value.tax_threshold).toBe(800);
    expect(result.value.currency).toBe("USD");
  });

  it("returns EU de minimis data correctly", () => {
    const result = getDeMinimis("EU");
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.duty_threshold).toBe(150);
    expect(result.value.tax_threshold).toBe(0);
    expect(result.value.currency).toBe("EUR");
  });

  it("is case-insensitive", () => {
    const result = getDeMinimis("us");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.country_code).toBe("US");
    }
  });

  it("returns error for unsupported country", () => {
    const result = getDeMinimis("XX");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("UNSUPPORTED_COUNTRY");
      expect(result.error.details?.supported_countries).toBeDefined();
    }
  });

  it("India has zero de minimis (always dutiable)", () => {
    const result = getDeMinimis("IN");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.duty_threshold).toBe(0);
      expect(result.value.tax_threshold).toBe(0);
    }
  });

  it("Australia has high duty threshold but zero tax threshold", () => {
    const result = getDeMinimis("AU");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.duty_threshold).toBe(1000);
      expect(result.value.tax_threshold).toBe(0);
    }
  });
});

describe("listDeMinimisCountries", () => {
  it("returns an array of country codes", () => {
    const countries = listDeMinimisCountries();
    expect(countries.length).toBeGreaterThan(10);
    expect(countries).toContain("US");
    expect(countries).toContain("EU");
    expect(countries).toContain("JP");
  });

  it("does not include the _comment key", () => {
    const countries = listDeMinimisCountries();
    expect(countries).not.toContain("_comment");
  });
});
