/**
 * Generates a full OpenAPI 3.1 spec from Zod schemas.
 * Run with: npm run generate-openapi
 * Output: openapi.json at project root.
 */
import { writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { OpenAPIRegistry, OpenApiGeneratorV31, extendZodWithOpenApi } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

extendZodWithOpenApi(z);

const __dirname = dirname(fileURLToPath(import.meta.url));
const registry = new OpenAPIRegistry();

// --- Shared schemas ---
const ProblemDetailsSchema = z
  .object({
    type: z.string().openapi({ example: "https://landed-cost-api.com/errors/validation-error" }),
    title: z.string().openapi({ example: "Validation Error" }),
    status: z.number().int().openapi({ example: 400 }),
    detail: z.string().openapi({ example: "The 'hs_code' field is required." }),
    instance: z.string().openapi({ example: "/v1/landed-cost" }),
    request_id: z.string().openapi({ example: "018f1a2b-3c4d-7e8f-9a0b-1c2d3e4f5a6b" }),
  })
  .openapi("ProblemDetails");

registry.register("ProblemDetails", ProblemDetailsSchema);

const MetaSchema = z
  .object({
    cached: z.boolean().openapi({ example: false }),
    computation_time_ms: z.number().openapi({ example: 12 }),
  })
  .openapi("Meta");

registry.register("Meta", MetaSchema);

// --- Landed cost schemas ---
const LandedCostInputSchema = z
  .object({
    origin_country: z.string().length(2).openapi({ example: "CN", description: "ISO 3166-1 alpha-2 origin country" }),
    destination_country: z.string().length(2).openapi({ example: "US", description: "ISO 3166-1 alpha-2 destination country" }),
    hs_code: z.string().regex(/^\d{4}\.\d{2}$/).openapi({ example: "6109.10", description: "6-digit HS code (NNNN.NN format)" }),
    declared_value: z.number().positive().openapi({ example: 89.99, description: "Product value in origin currency" }),
    currency: z.string().length(3).openapi({ example: "USD", description: "ISO 4217 currency code" }),
    weight_kg: z.number().nonnegative().optional().openapi({ example: 0.5, description: "Shipment weight in kg" }),
    shipping_cost: z.number().nonnegative().optional().openapi({ example: 12.50, description: "Shipping cost in declared currency" }),
    insurance_cost: z.number().nonnegative().optional().openapi({ example: 2.00, description: "Insurance cost in declared currency" }),
  })
  .openapi("LandedCostInput");

registry.register("LandedCostInput", LandedCostInputSchema);

const CostBreakdownSchema = z
  .object({
    declared_value: z.number().openapi({ example: 89.99 }),
    shipping_cost: z.number().openapi({ example: 12.50 }),
    insurance_cost: z.number().openapi({ example: 2.00 }),
    cif_value: z.number().openapi({ example: 104.49, description: "Cost + Insurance + Freight (customs valuation basis)" }),
    duty_rate: z.number().openapi({ example: 16.5, description: "Duty rate as a percentage" }),
    duty_amount: z.number().openapi({ example: 0, description: "Customs duty amount (0 if de minimis applied)" }),
    tax_name: z.string().openapi({ example: "VAT" }),
    tax_rate: z.number().openapi({ example: 20, description: "Import tax rate as a percentage" }),
    tax_amount: z.number().openapi({ example: 20.90, description: "Import tax amount" }),
    total_landed_cost: z.number().openapi({ example: 125.39 }),
    currency: z.string().openapi({ example: "USD" }),
    de_minimis_applied: z.boolean().openapi({ example: false, description: "True if duty was waived due to de minimis threshold" }),
    origin_country: z.string().openapi({ example: "CN" }),
    destination_country: z.string().openapi({ example: "US" }),
    hs_code: z.string().openapi({ example: "6109.10" }),
  })
  .openapi("CostBreakdown");

registry.register("CostBreakdown", CostBreakdownSchema);

const LandedCostResponseSchema = z
  .object({
    breakdown: CostBreakdownSchema,
    request_id: z.string().openapi({ example: "018f1a2b-3c4d-7e8f-9a0b-1c2d3e4f5a6b" }),
    meta: MetaSchema,
  })
  .openapi("LandedCostResponse");

registry.register("LandedCostResponse", LandedCostResponseSchema);

// --- HS code schemas ---
const HsCodeResultSchema = z
  .object({
    code: z.string().openapi({ example: "6109.10" }),
    description: z.string().openapi({ example: "T-shirts, singlets and other vests, of cotton, knitted" }),
    section: z.string().openapi({ example: "XI" }),
    chapter: z.number().openapi({ example: 61 }),
    score: z.number().openapi({ example: 0.8, description: "Relevance score 0-1" }),
  })
  .openapi("HsCodeResult");

registry.register("HsCodeResult", HsCodeResultSchema);

const HsCodeSearchResponseSchema = z
  .object({
    results: z.array(HsCodeResultSchema),
    query: z.string().openapi({ example: "cotton t-shirt" }),
    total: z.number().openapi({ example: 2 }),
    request_id: z.string().openapi({ example: "018f1a2b-3c4d-7e8f-9a0b-1c2d3e4f5a6b" }),
    meta: MetaSchema,
  })
  .openapi("HsCodeSearchResponse");

registry.register("HsCodeSearchResponse", HsCodeSearchResponseSchema);

// --- De minimis schemas ---
const DeMinimisResultSchema = z
  .object({
    country_code: z.string().openapi({ example: "US" }),
    duty_threshold: z.number().openapi({ example: 800, description: "Value below which duty is waived" }),
    tax_threshold: z.number().openapi({ example: 800, description: "Value below which import tax is waived" }),
    currency: z.string().openapi({ example: "USD" }),
    notes: z.string().openapi({ example: "Raised from $200 to $800 under Trade Facilitation and Trade Enforcement Act (2016)" }),
  })
  .openapi("DeMinimisResult");

registry.register("DeMinimisResult", DeMinimisResultSchema);

const DeMinimisResponseSchema = z
  .object({
    de_minimis: DeMinimisResultSchema,
    request_id: z.string().openapi({ example: "018f1a2b-3c4d-7e8f-9a0b-1c2d3e4f5a6b" }),
    meta: MetaSchema,
  })
  .openapi("DeMinimisResponse");

registry.register("DeMinimisResponse", DeMinimisResponseSchema);

// --- Security scheme ---
// The API is distributed via the RapidAPI marketplace. End users authenticate
// with their RapidAPI key (X-RapidAPI-Key); RapidAPI's gateway validates the
// subscription and forwards the request with X-RapidAPI-Proxy-Secret, which
// this API verifies internally.
registry.registerComponent("securitySchemes", "RapidApiKey", {
  type: "apiKey",
  in: "header",
  name: "X-RapidAPI-Key",
  description:
    "Your RapidAPI key (from https://rapidapi.com/developer/dashboard). Rate limiting and billing are handled by the RapidAPI gateway.",
});

// --- Endpoints ---
registry.registerPath({
  method: "post",
  path: "/v1/landed-cost",
  summary: "Calculate landed cost",
  description: "Calculates the total landed cost for a cross-border shipment, including customs duty, import taxes, and all fees.",
  tags: ["Landed Cost"],
  security: [{ RapidApiKey: [] }],
  request: {
    headers: z.object({
      "Idempotency-Key": z.string().optional().openapi({
        description: "Optional idempotency key. Repeat requests with the same key return the cached response for 24h.",
        example: "my-unique-request-id-001",
      }),
    }),
    body: {
      required: true,
      content: {
        "application/json": {
          schema: LandedCostInputSchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: "Landed cost calculated successfully",
      content: { "application/json": { schema: LandedCostResponseSchema } },
    },
    400: { description: "Validation error", content: { "application/json": { schema: ProblemDetailsSchema } } },
    401: { description: "Missing or invalid RapidAPI key (gateway authentication failed)", content: { "application/json": { schema: ProblemDetailsSchema } } },
    422: { description: "Unsupported country or HS code", content: { "application/json": { schema: ProblemDetailsSchema } } },
    429: { description: "Rate limit exceeded (enforced by the RapidAPI gateway based on your subscription tier)", content: { "application/json": { schema: ProblemDetailsSchema } } },
  },
});

registry.registerPath({
  method: "get",
  path: "/v1/hs-codes/search",
  summary: "Search HS codes",
  description: "Fuzzy-searches the HS (Harmonized System) code database by product description or partial code. Returns ranked results.",
  tags: ["HS Codes"],
  security: [{ RapidApiKey: [] }],
  request: {
    query: z.object({
      q: z.string().min(2).openapi({ example: "ceramic mug", description: "Search query (product description or partial code)" }),
      limit: z.coerce.number().int().min(1).max(50).optional().openapi({ example: 10, description: "Max results (default 10)" }),
    }),
  },
  responses: {
    200: {
      description: "Search results",
      headers: z.object({ "Cache-Control": z.string().optional() }),
      content: { "application/json": { schema: HsCodeSearchResponseSchema } },
    },
    400: { description: "Invalid query", content: { "application/json": { schema: ProblemDetailsSchema } } },
    401: { description: "Missing or invalid RapidAPI key (gateway authentication failed)", content: { "application/json": { schema: ProblemDetailsSchema } } },
    429: { description: "Rate limit exceeded (enforced by the RapidAPI gateway based on your subscription tier)", content: { "application/json": { schema: ProblemDetailsSchema } } },
  },
});

registry.registerPath({
  method: "get",
  path: "/v1/de-minimis/{country_code}",
  summary: "Get de minimis threshold",
  description: "Returns the duty-free import threshold (de minimis) for the given country. Values below this threshold are exempt from duty and/or import tax.",
  tags: ["De Minimis"],
  security: [{ RapidApiKey: [] }],
  request: {
    params: z.object({
      country_code: z.string().length(2).openapi({ example: "US", description: "ISO 3166-1 alpha-2 country code" }),
    }),
  },
  responses: {
    200: {
      description: "De minimis threshold data",
      headers: z.object({ "Cache-Control": z.string().optional() }),
      content: { "application/json": { schema: DeMinimisResponseSchema } },
    },
    400: { description: "Invalid country code", content: { "application/json": { schema: ProblemDetailsSchema } } },
    401: { description: "Missing or invalid RapidAPI key (gateway authentication failed)", content: { "application/json": { schema: ProblemDetailsSchema } } },
    404: { description: "Country not found in dataset", content: { "application/json": { schema: ProblemDetailsSchema } } },
    429: { description: "Rate limit exceeded (enforced by the RapidAPI gateway based on your subscription tier)", content: { "application/json": { schema: ProblemDetailsSchema } } },
  },
});

registry.registerPath({
  method: "get",
  path: "/health",
  summary: "Health check",
  description: "Returns API health status. No authentication required.",
  tags: ["System"],
  responses: {
    200: {
      description: "API is healthy",
      content: {
        "application/json": {
          schema: z.object({
            status: z.literal("ok"),
            version: z.string(),
            timestamp: z.string(),
          }),
        },
      },
    },
  },
});

// --- Generate ---
const generator = new OpenApiGeneratorV31(registry.definitions);
const spec = generator.generateDocument({
  openapi: "3.1.0",
  info: {
    title: "Landed Cost Calculator API",
    version: "1.0.0",
    description: "Calculate cross-border landed costs — customs duties, import taxes, and total cost to deliver — for any country pair, HS code, and declared value. Distributed via the RapidAPI marketplace; authenticate with your X-RapidAPI-Key header.",
    contact: { email: "support@landed-cost-api.com" },
    license: { name: "MIT" },
  },
  servers: [
    { url: "https://landed-cost-calculator.p.rapidapi.com", description: "RapidAPI gateway (production)" },
    { url: "http://localhost:3000", description: "Local development" },
  ],
  tags: [
    { name: "Landed Cost", description: "Core landed cost calculation" },
    { name: "HS Codes", description: "Harmonized System code search" },
    { name: "De Minimis", description: "Duty-free threshold lookups" },
    { name: "System", description: "Health and status endpoints" },
  ],
});

const outputPath = resolve(__dirname, "../openapi.json");
writeFileSync(outputPath, JSON.stringify(spec, null, 2), "utf-8");
console.log(`✓ OpenAPI spec written to ${outputPath}`);

// Validate top-level fields
const required = ["openapi", "info", "paths", "components"];
for (const field of required) {
  if (!(field in spec)) throw new Error(`OpenAPI spec is missing required field: ${field}`);
}
console.log("✓ Spec validated — all required top-level fields present");
