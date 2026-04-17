import { describe, it, expect } from "vitest";
import { calculateLandedCost } from "../../src/services/landed-cost.js";
import type { LandedCostInput } from "../../src/schemas/landed-cost.js";

describe("calculateLandedCost", () => {
  const baseInput: LandedCostInput = {
    origin_country: "CN",
    destination_country: "US",
    hs_code: "6109.10",
    declared_value: 100,
    currency: "USD",
    shipping_cost: 15,
    insurance_cost: 5,
  };

  it("calculates correctly for a basic US-bound textile shipment", async () => {
    const result = await calculateLandedCost(baseInput);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const b = result.value;
    expect(b.origin_country).toBe("CN");
    expect(b.destination_country).toBe("US");
    expect(b.hs_code).toBe("6109.10");
    expect(b.declared_value).toBe(100);
    expect(b.shipping_cost).toBe(15);
    expect(b.insurance_cost).toBe(5);

    // CIF = 100 + 15 + 5 = 120
    expect(b.cif_value).toBe(120);

    // US duty on chapter 61 (textiles) = 16.5%
    expect(b.duty_rate).toBe(16.5);

    // US de minimis is $800, CIF $120 < $800 → duty exempt
    expect(b.de_minimis_applied).toBe(true);
    expect(b.duty_amount).toBe(0);

    // US has no federal import VAT (0%)
    expect(b.tax_rate).toBe(0);
    expect(b.tax_amount).toBe(0);

    // Total = 100 + 15 + 5 + 0 + 0 = 120
    expect(b.total_landed_cost).toBe(120);
  });

  it("applies duty when value exceeds de minimis threshold", async () => {
    const highValueInput: LandedCostInput = {
      ...baseInput,
      declared_value: 1000,
      shipping_cost: 50,
      insurance_cost: 10,
    };
    const result = await calculateLandedCost(highValueInput);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const b = result.value;
    // CIF = 1000 + 50 + 10 = 1060 > US de minimis ($800)
    expect(b.cif_value).toBe(1060);
    expect(b.de_minimis_applied).toBe(false);

    // Duty = 1060 × 16.5% = 174.90
    expect(b.duty_amount).toBe(174.9);
  });

  it("calculates VAT for EU-bound shipments", async () => {
    const euInput: LandedCostInput = {
      origin_country: "CN",
      destination_country: "EU",
      hs_code: "6109.10",
      declared_value: 200,
      currency: "EUR",
      shipping_cost: 20,
      insurance_cost: 0,
    };
    const result = await calculateLandedCost(euInput);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const b = result.value;
    // CIF = 220 > EU de minimis (€150) → duty applies
    expect(b.cif_value).toBe(220);
    expect(b.de_minimis_applied).toBe(false);

    // EU duty on chapter 61 = 12%
    expect(b.duty_rate).toBe(12);
    expect(b.duty_amount).toBe(26.4); // 220 × 0.12

    // EU VAT = 21% on (CIF + duty) = (220 + 26.4) × 0.21 = 51.744 → 51.74
    expect(b.tax_name).toBe("VAT");
    expect(b.tax_rate).toBe(21);
    expect(b.tax_amount).toBeCloseTo(51.74, 1);
  });

  it("handles zero-duty electronics (ITA exemption)", async () => {
    const electronicsInput: LandedCostInput = {
      origin_country: "CN",
      destination_country: "US",
      hs_code: "8471.30",
      declared_value: 2000,
      currency: "USD",
      shipping_cost: 30,
      insurance_cost: 10,
    };
    const result = await calculateLandedCost(electronicsInput);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    // US chapter 84 duty rate = 0% (ITA)
    expect(result.value.duty_rate).toBe(0);
    expect(result.value.duty_amount).toBe(0);
  });

  it("handles Singapore (zero-tariff country)", async () => {
    const sgInput: LandedCostInput = {
      origin_country: "US",
      destination_country: "SG",
      hs_code: "6109.10",
      declared_value: 50,
      currency: "USD",
      shipping_cost: 10,
      insurance_cost: 0,
    };
    const result = await calculateLandedCost(sgInput);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    // Singapore has 0% duty on everything
    expect(result.value.duty_rate).toBe(0);
    expect(result.value.duty_amount).toBe(0);
  });

  it("returns error for unsupported destination country", async () => {
    const badInput: LandedCostInput = {
      ...baseInput,
      destination_country: "XX",
    };
    const result = await calculateLandedCost(badInput);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("UNSUPPORTED_DESTINATION");
    }
  });

  it("handles zero shipping and insurance", async () => {
    const noExtras: LandedCostInput = {
      ...baseInput,
      shipping_cost: 0,
      insurance_cost: 0,
    };
    const result = await calculateLandedCost(noExtras);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.cif_value).toBe(100);
    expect(result.value.shipping_cost).toBe(0);
    expect(result.value.insurance_cost).toBe(0);
  });

  it("handles India (no de minimis — always dutiable)", async () => {
    const indiaInput: LandedCostInput = {
      origin_country: "US",
      destination_country: "IN",
      hs_code: "8517.12",
      declared_value: 5,
      currency: "USD",
      shipping_cost: 0,
      insurance_cost: 0,
    };
    const result = await calculateLandedCost(indiaInput);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    // India has de minimis of 0 — even $5 gets taxed
    expect(result.value.de_minimis_applied).toBe(false);
    expect(result.value.duty_amount).toBeGreaterThan(0);
    expect(result.value.tax_amount).toBeGreaterThan(0);
  });

  // Property-based: total landed cost is always ≥ declared value
  it("total landed cost is always >= declared value + shipping + insurance", async () => {
    const scenarios: LandedCostInput[] = [
      { ...baseInput, declared_value: 1 },
      { ...baseInput, declared_value: 100 },
      { ...baseInput, declared_value: 10000 },
      { ...baseInput, destination_country: "EU", currency: "EUR" },
      { ...baseInput, destination_country: "JP", declared_value: 500 },
      { ...baseInput, destination_country: "BR", declared_value: 200 },
    ];

    for (const input of scenarios) {
      const result = await calculateLandedCost(input);
      if (result.ok) {
        const minCost = input.declared_value + (input.shipping_cost ?? 0) + (input.insurance_cost ?? 0);
        expect(result.value.total_landed_cost).toBeGreaterThanOrEqual(minCost);
      }
    }
  });

  // Property-based: CIF = declared_value + shipping + insurance
  it("CIF always equals declared value + shipping + insurance", async () => {
    const inputs: LandedCostInput[] = [
      { ...baseInput, declared_value: 50, shipping_cost: 10, insurance_cost: 2 },
      { ...baseInput, declared_value: 999.99, shipping_cost: 0, insurance_cost: 0 },
      { ...baseInput, declared_value: 0.01, shipping_cost: 100, insurance_cost: 50 },
    ];

    for (const input of inputs) {
      const result = await calculateLandedCost(input);
      if (result.ok) {
        const expectedCif = input.declared_value + (input.shipping_cost ?? 0) + (input.insurance_cost ?? 0);
        expect(result.value.cif_value).toBeCloseTo(expectedCif, 2);
      }
    }
  });

  // Property-based: duty_amount is always non-negative
  it("duty and tax amounts are always non-negative", async () => {
    const countries = ["US", "EU", "GB", "CA", "AU", "JP", "CN", "IN", "BR", "SG"];
    for (const dest of countries) {
      const input: LandedCostInput = {
        ...baseInput,
        destination_country: dest,
        declared_value: 500,
      };
      const result = await calculateLandedCost(input);
      if (result.ok) {
        expect(result.value.duty_amount).toBeGreaterThanOrEqual(0);
        expect(result.value.tax_amount).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
