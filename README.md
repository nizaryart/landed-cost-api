# Landed Cost Calculator API

A production-ready API that calculates cross-border landed costs — customs duties, import taxes, and total delivery cost — for any country pair, HS code, and declared value.

Built for indie e-commerce developers, Shopify app builders, and 3PL integrators who need accurate landed cost estimates without maintaining their own tariff tables.

**Distributed via the [RapidAPI marketplace](https://rapidapi.com)** — the gateway handles authentication, rate limiting, billing, and analytics. This repo implements only the calculation service.

---

## Quickstart

**4 steps to your first successful call:**

**1. Subscribe on RapidAPI**

Go to the API listing on [RapidAPI](https://rapidapi.com/), pick a plan (free tier available), and copy your `X-RapidAPI-Key` from the dashboard.

**2. Make a call via the gateway**

```bash
curl -X POST https://landed-cost-calculator.p.rapidapi.com/v1/landed-cost \
  -H "Content-Type: application/json" \
  -H "X-RapidAPI-Key: YOUR_RAPIDAPI_KEY" \
  -H "X-RapidAPI-Host: landed-cost-calculator.p.rapidapi.com" \
  -d '{
    "origin_country": "CN",
    "destination_country": "DE",
    "hs_code": "6109.10",
    "declared_value": 35.00,
    "currency": "USD",
    "shipping_cost": 8.50,
    "insurance_cost": 1.00
  }'
```

**3. See the response**

```json
{
  "breakdown": {
    "declared_value": 35.00,
    "shipping_cost": 8.50,
    "insurance_cost": 1.00,
    "cif_value": 44.50,
    "duty_rate": 12,
    "duty_amount": 5.34,
    "tax_name": "VAT",
    "tax_rate": 21,
    "tax_amount": 10.47,
    "total_landed_cost": 55.31,
    "currency": "USD",
    "de_minimis_applied": false,
    "origin_country": "CN",
    "destination_country": "DE",
    "hs_code": "6109.10"
  },
  "request_id": "018f1a2b-3c4d-7e8f-9a0b-1c2d3e4f5a6b",
  "meta": { "cached": false, "computation_time_ms": 3 }
}
```

**4. (Optional) Run it locally**

```bash
git clone https://github.com/yourorg/landed-cost-api
cd landed-cost-api
npm install
npm run dev
# → API running at http://localhost:3000 (auth bypassed in dev when RAPIDAPI_PROXY_SECRET is unset)
```

---

## Authentication

Authentication is handled by the RapidAPI gateway, not by this API directly.

- **End users** send `X-RapidAPI-Key` (and `X-RapidAPI-Host`) to the RapidAPI gateway URL.
- **The gateway** validates the subscription, enforces the rate limit for that tier, and forwards the request to the origin server with a shared `X-RapidAPI-Proxy-Secret` header.
- **This API** verifies that secret matches the configured `RAPIDAPI_PROXY_SECRET` environment variable — rejecting anything that bypassed the gateway.

You never need to manage API keys, rotation, billing, or rate-limit counters yourself — RapidAPI does all of it.

For local development, leave `RAPIDAPI_PROXY_SECRET` unset to bypass the secret check.

---

## Endpoint Reference

### POST /v1/landed-cost

Calculates the full landed cost breakdown for a cross-border shipment.

**Headers**

| Header | Required | Description |
|--------|----------|-------------|
| `X-RapidAPI-Key` | Yes | Your RapidAPI key (when calling via the gateway) |
| `X-RapidAPI-Host` | Yes | `landed-cost-calculator.p.rapidapi.com` (when calling via the gateway) |
| `Content-Type` | Yes | `application/json` |
| `Idempotency-Key` | No | Unique string; response is cached 24h and replayed on retries |

**Request body**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `origin_country` | string | Yes | ISO 3166-1 alpha-2 code (e.g., `CN`, `US`) |
| `destination_country` | string | Yes | ISO 3166-1 alpha-2 code |
| `hs_code` | string | Yes | 6-digit HS code in `NNNN.NN` format (e.g., `8471.30`) |
| `declared_value` | number | Yes | Product value in `currency` |
| `currency` | string | Yes | ISO 4217 code (e.g., `USD`, `EUR`) |
| `shipping_cost` | number | No | Default: `0` |
| `insurance_cost` | number | No | Default: `0` |
| `weight_kg` | number | No | Shipment weight in kilograms |

**Example**

```bash
curl -X POST https://landed-cost-calculator.p.rapidapi.com/v1/landed-cost \
  -H "X-RapidAPI-Key: YOUR_RAPIDAPI_KEY" \
  -H "X-RapidAPI-Host: landed-cost-calculator.p.rapidapi.com" \
  -H "Content-Type: application/json" \
  -d '{
    "origin_country": "US",
    "destination_country": "GB",
    "hs_code": "8471.30",
    "declared_value": 1200.00,
    "currency": "USD",
    "shipping_cost": 25.00
  }'
```

---

### GET /v1/hs-codes/search

Fuzzy-searches the HS code database by product description or partial code.

**Query parameters**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `q` | string | Yes | Search query (min 2 chars) |
| `limit` | integer | No | Max results to return (1-50, default 10) |

**Example**

```bash
curl "https://landed-cost-calculator.p.rapidapi.com/v1/hs-codes/search?q=ceramic+mug&limit=5" \
  -H "X-RapidAPI-Key: YOUR_RAPIDAPI_KEY" \
  -H "X-RapidAPI-Host: landed-cost-calculator.p.rapidapi.com"
```

**Response**

```json
{
  "results": [
    {
      "code": "6911.10",
      "description": "Tableware and kitchenware, of porcelain or china",
      "section": "XIII",
      "chapter": 69,
      "score": 0.533
    }
  ],
  "query": "ceramic mug",
  "total": 1,
  "request_id": "018f1a2b-...",
  "meta": { "cached": false, "computation_time_ms": 1 }
}
```

---

### GET /v1/de-minimis/:country_code

Returns the duty-free import threshold (de minimis) for a country.

**Path parameter:** `country_code` — ISO 3166-1 alpha-2 (e.g., `US`, `EU`, `JP`).

**Example**

```bash
curl "https://landed-cost-calculator.p.rapidapi.com/v1/de-minimis/US" \
  -H "X-RapidAPI-Key: YOUR_RAPIDAPI_KEY" \
  -H "X-RapidAPI-Host: landed-cost-calculator.p.rapidapi.com"
```

**Response**

```json
{
  "de_minimis": {
    "country_code": "US",
    "duty_threshold": 800,
    "tax_threshold": 800,
    "currency": "USD",
    "notes": "Raised from $200 to $800 under Trade Facilitation and Trade Enforcement Act (2016)"
  },
  "request_id": "018f1a2b-...",
  "meta": { "cached": false, "computation_time_ms": 0 }
}
```

---

### GET /health

Returns API health status. No authentication required.

```bash
curl https://landed-cost-calculator.p.rapidapi.com/health
# {"status":"ok","version":"v1","timestamp":"2025-01-15T10:30:00.000Z"}
```

---

## Exchange Rates

De minimis comparisons convert the CIF value into the destination country's threshold currency using live ECB rates from the [Frankfurter API](https://www.frankfurter.app/), cached in-memory for 1 hour per instance. If the upstream is unreachable, the service falls back automatically to the static snapshot in `src/data/exchange-rates.json`.

---

## Error Reference

All errors follow [RFC 7807 Problem Details](https://www.rfc-editor.org/rfc/rfc7807) format.

```json
{
  "type": "https://landed-cost-api.com/errors/validation-error",
  "title": "Validation Error",
  "status": 400,
  "detail": "One or more fields are invalid. See 'errors' for details.",
  "instance": "/v1/landed-cost",
  "request_id": "018f1a2b-3c4d-7e8f-9a0b-1c2d3e4f5a6b",
  "errors": [{ "field": "hs_code", "message": "HS code must be in format NNNN.NN" }]
}
```

| Status | Type slug | Meaning | Fix |
|--------|-----------|---------|-----|
| `400` | `validation-error` | Request body or query params are invalid | Check the `errors` array for field-level messages |
| `401` | `unauthorized` | Missing or invalid RapidAPI credentials (gateway rejection) | Check that `X-RapidAPI-Key` is valid and your subscription is active |
| `404` | `unsupported-country` | No data for the requested country | Use a supported country code |
| `422` | `unsupported-destination` | No duty rate data for the destination country | Try a different destination or contact support |
| `429` | `rate-limit-exceeded` | RapidAPI subscription quota exhausted | Wait for reset or upgrade your plan on RapidAPI |
| `500` | `internal-server-error` | Unexpected server error | Retry with exponential backoff; include `request_id` in support tickets |

Rate-limit and quota headers (`X-RateLimit-*`, `Retry-After`) are **set by the RapidAPI gateway**, not by this API.

---

## Local Development

```bash
# Clone
git clone https://github.com/yourorg/landed-cost-api
cd landed-cost-api

# Install dependencies
npm install

# Start dev server (auto-reloads on change)
npm run dev
# → http://localhost:3000

# Run all tests
npm test

# Typecheck
npm run typecheck

# Regenerate OpenAPI spec
npm run generate-openapi
# → outputs openapi.json
```

**Auth in dev:** when `RAPIDAPI_PROXY_SECRET` is unset, the `rapidApiAuth` middleware short-circuits and lets every request through. To exercise the gateway path locally, set the env var and send `X-RapidAPI-Proxy-Secret: <same-value>` on each request.

### Project structure

```
src/
  index.ts          # Server entry point
  app.ts            # Hono app wiring
  types.ts          # Shared TypeScript types
  routes/           # One file per resource
  services/         # Calculation engines (pure functions)
  middleware/       # RapidAPI auth, error handling, request ID
  schemas/          # Zod schemas (validation + OpenAPI generation)
  data/             # Static JSON lookup data (HS codes, tariffs, thresholds)
  utils/            # Shared helpers (TTL cache, Result type, cache keys)
tests/
  unit/             # Service-layer tests
  integration/      # Endpoint tests
scripts/
  generate-openapi.ts
```

---

## Supported Countries

Duty rates and de minimis data are included for:

`US` `EU` `GB` `CA` `AU` `JP` `CN` `IN` `BR` `MX` `KR` `SG` `AE` `ZA` `NG` `CH` `NZ` `TH` `NO` `IL`

Tax rates additionally cover individual EU member states: `DE` `FR` `IT` `ES` `NL` `BE` `AT` `IE` `PT` `FI` `GR`.

---

## License

MIT
