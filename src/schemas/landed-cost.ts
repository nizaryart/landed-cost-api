import { z } from "zod";

/** Two-letter ISO 3166-1 country code */
const countryCode = z
  .string()
  .length(2)
  .toUpperCase()
  .describe("ISO 3166-1 alpha-2 country code (e.g., US, GB, DE)");

export const LandedCostInputSchema = z
  .object({
    origin_country: countryCode,
    destination_country: countryCode,
    hs_code: z
      .string()
      .regex(/^\d{4}\.\d{2}$/, "HS code must be in format NNNN.NN (e.g., 8471.30)")
      .describe("6-digit Harmonized System code"),
    declared_value: z
      .number()
      .positive("Declared value must be positive")
      .describe("Product value in the origin country's currency"),
    currency: z
      .string()
      .length(3)
      .toUpperCase()
      .describe("ISO 4217 currency code of the declared value (e.g., USD, EUR)"),
    weight_kg: z
      .number()
      .nonnegative("Weight cannot be negative")
      .optional()
      .describe("Shipment weight in kilograms"),
    shipping_cost: z
      .number()
      .nonnegative("Shipping cost cannot be negative")
      .optional()
      .default(0)
      .describe("Shipping cost in the declared currency"),
    insurance_cost: z
      .number()
      .nonnegative("Insurance cost cannot be negative")
      .optional()
      .default(0)
      .describe("Insurance cost in the declared currency"),
  })
  .strict();

export type LandedCostInput = z.infer<typeof LandedCostInputSchema>;

export const CostBreakdownSchema = z.object({
  declared_value: z.number().describe("Original declared product value"),
  shipping_cost: z.number().describe("Shipping cost"),
  insurance_cost: z.number().describe("Insurance cost"),
  cif_value: z.number().describe("CIF value (Cost + Insurance + Freight) — basis for duty calculation"),
  duty_rate: z.number().describe("Applied duty rate as a percentage"),
  duty_amount: z.number().describe("Calculated customs duty"),
  tax_name: z.string().describe("Name of the import tax (VAT, GST, etc.)"),
  tax_rate: z.number().describe("Applied tax rate as a percentage"),
  tax_amount: z.number().describe("Calculated import tax (applied on CIF + duty)"),
  total_landed_cost: z.number().describe("Total landed cost: declared value + shipping + insurance + duty + tax"),
  currency: z.string().describe("Currency of all amounts in this breakdown"),
  de_minimis_applied: z.boolean().describe("Whether de minimis threshold exempted duty"),
  origin_country: z.string(),
  destination_country: z.string(),
  hs_code: z.string(),
});

export type CostBreakdown = z.infer<typeof CostBreakdownSchema>;

export const LandedCostResponseSchema = z.object({
  breakdown: CostBreakdownSchema,
  request_id: z.string(),
  meta: z.object({
    cached: z.boolean(),
    computation_time_ms: z.number(),
  }),
});

export type LandedCostResponse = z.infer<typeof LandedCostResponseSchema>;
