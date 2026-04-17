import { createTtlCache } from "../utils/ttl-cache.js";
import { exchangeRates as staticRates } from "./data-loader.js";

/**
 * Live exchange rate fetcher.
 *
 * Primary source: Frankfurter API (https://frankfurter.app)
 *   - Free, no API key required
 *   - Data sourced from the European Central Bank (ECB)
 *   - Updated daily around 16:00 CET
 *   - ~35 currencies supported
 *
 * Strategy:
 *   1. Check in-memory cache (1hr TTL)
 *   2. Fetch from Frankfurter API
 *   3. Fall back to static snapshot if API is down
 *
 * The cache stores the full rate map, not individual pairs,
 * because Frankfurter returns all rates in a single call.
 */

/** Cache TTL: 1 hour in milliseconds. ECB publishes once daily. */
const EXCHANGE_RATE_CACHE_TTL_MS = 60 * 60 * 1000;

const cache = createTtlCache<Record<string, number>>();
const CACHE_KEY = "exchange_rates_usd";

/** Frankfurter API base URL — converts from USD to all supported currencies */
const FRANKFURTER_URL = "https://api.frankfurter.app/latest?from=USD";

interface FrankfurterResponse {
  base: string;
  date: string;
  rates: Record<string, number>;
}

/**
 * Returns a map of currency → USD exchange rate.
 * Same format as the static exchange-rates.json but with live data.
 *
 * Frankfurter returns rates as "1 USD = X currency" (e.g., EUR: 0.92).
 * We need "1 currency = X USD" to match our static format.
 * Conversion: usdRate = 1 / frankfurterRate
 */
export async function getLiveExchangeRates(): Promise<Record<string, number>> {
  // Check cache first
  const cached = cache.get(CACHE_KEY);
  if (cached) return cached;

  try {
    const response = await fetch(FRANKFURTER_URL, {
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      console.warn(`[exchange-rates] Frankfurter API returned ${response.status}, using static fallback`);
      return staticRates;
    }

    const data = (await response.json()) as FrankfurterResponse;

    // Convert from "1 USD = X currency" to "1 currency = X USD"
    const rates: Record<string, number> = { USD: 1.0 };
    for (const [currency, rate] of Object.entries(data.rates)) {
      if (rate > 0) {
        rates[currency] = Math.round((1 / rate) * 1_000_000) / 1_000_000;
      }
    }

    cache.set(CACHE_KEY, rates, EXCHANGE_RATE_CACHE_TTL_MS);
    console.log(`[exchange-rates] Fetched live rates for ${Object.keys(rates).length} currencies (date: ${data.date})`);
    return rates;
  } catch (error) {
    console.warn("[exchange-rates] Failed to fetch live rates, using static fallback:", (error as Error).message);
    return staticRates;
  }
}

/** Clears the exchange rate cache. Useful for testing. */
export function clearExchangeRateCache(): void {
  cache.clear();
}
