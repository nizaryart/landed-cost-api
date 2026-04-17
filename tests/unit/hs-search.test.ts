import { describe, it, expect } from "vitest";
import { searchHsCodes } from "../../src/services/hs-search.js";

describe("searchHsCodes", () => {
  it("finds results by exact code", () => {
    const result = searchHsCodes("8471.30", 10);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.length).toBeGreaterThan(0);
      expect(result.value[0]!.code).toBe("8471.30");
      expect(result.value[0]!.score).toBe(1.0);
    }
  });

  it("finds results by code prefix", () => {
    const result = searchHsCodes("8471", 10);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.length).toBeGreaterThan(0);
      // All results should start with 8471
      for (const entry of result.value) {
        expect(entry.code.startsWith("8471")).toBe(true);
      }
    }
  });

  it("finds results by description keyword", () => {
    const result = searchHsCodes("laptop", 10);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.length).toBeGreaterThan(0);
      // Should find the portable data-processing machines entry
      expect(result.value.some((r) => r.code === "8471.30")).toBe(true);
    }
  });

  it("finds results by multi-word description", () => {
    const result = searchHsCodes("cotton t-shirts knitted", 10);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.length).toBeGreaterThan(0);
    }
  });

  it("returns empty array for nonsense query", () => {
    const result = searchHsCodes("xyzzyflurble", 10);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toEqual([]);
    }
  });

  it("respects the limit parameter", () => {
    const result = searchHsCodes("of", 3);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.length).toBeLessThanOrEqual(3);
    }
  });

  it("results are sorted by score descending", () => {
    const result = searchHsCodes("footwear", 10);
    expect(result.ok).toBe(true);
    if (result.ok && result.value.length > 1) {
      for (let i = 1; i < result.value.length; i++) {
        expect(result.value[i]!.score).toBeLessThanOrEqual(result.value[i - 1]!.score);
      }
    }
  });

  // Property-based: score is always between 0 and 1
  it("all scores are between 0 and 1 inclusive", () => {
    const queries = ["phone", "shoe", "bag", "coffee", "wine", "toy", "chair"];
    for (const q of queries) {
      const result = searchHsCodes(q, 50);
      if (result.ok) {
        for (const entry of result.value) {
          expect(entry.score).toBeGreaterThanOrEqual(0);
          expect(entry.score).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  // Property-based: exact code match always has score 1.0
  it("exact code matches always score 1.0", () => {
    const codes = ["8471.30", "6109.10", "8517.12", "0901.21", "7113.11"];
    for (const code of codes) {
      const result = searchHsCodes(code, 1);
      if (result.ok && result.value.length > 0) {
        expect(result.value[0]!.score).toBe(1.0);
        expect(result.value[0]!.code).toBe(code);
      }
    }
  });
});
