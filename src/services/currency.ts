import { exchangeRates as staticRates } from "./data-loader.js";
import { getLiveExchangeRates } from "./live-exchange-rates.js";
import { ok, err, type Result, type ServiceError } from "../utils/result.js";

/**
 * Converts an amount from one currency to another via USD cross-rate.
 *
 * Formula: amount × (source_to_USD / target_to_USD)
 *
 * Sync variant — uses the static exchange-rates.json snapshot.
 * Use this only when a rate map is already available; prefer
 * `convertCurrencyLive` for anything that should use fresh rates.
 */
export function convertCurrencyWithRates(
  amount: number,
  from: string,
  to: string,
  rates: Record<string, number>
): Result<number, ServiceError> {
  if (from === to) return ok(amount);

  const fromRate = rates[from];
  const toRate = rates[to];

  if (fromRate === undefined) {
    return err({ code: "UNSUPPORTED_CURRENCY", message: `Currency '${from}' is not supported` });
  }
  if (toRate === undefined) {
    return err({ code: "UNSUPPORTED_CURRENCY", message: `Currency '${to}' is not supported` });
  }

  /** Convert: source → USD → target */
  const usdAmount = amount * fromRate;
  const converted = usdAmount / toRate;

  return ok(roundCurrency(converted));
}

/**
 * Convenience wrapper that uses the static snapshot.
 * Kept for backward compatibility with existing unit tests.
 */
export function convertCurrency(
  amount: number,
  from: string,
  to: string
): Result<number, ServiceError> {
  return convertCurrencyWithRates(amount, from, to, staticRates);
}

/**
 * Async variant that uses live rates from Frankfurter API (ECB data)
 * with a 1hr in-memory cache. Falls back to the static snapshot if
 * the upstream API is unreachable.
 */
export async function convertCurrencyLive(
  amount: number,
  from: string,
  to: string
): Promise<Result<number, ServiceError>> {
  const rates = await getLiveExchangeRates();
  return convertCurrencyWithRates(amount, from, to, rates);
}

/**
 * Rounds to 2 decimal places.
 * The Number.EPSILON nudge corrects common floating-point artifacts
 * like (1.005 → 1.00) that would otherwise round down under IEEE 754.
 * Source: MDN "Rounding a number to the nearest 0.01".
 */
export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
