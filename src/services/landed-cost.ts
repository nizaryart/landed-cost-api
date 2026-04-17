import { dutyRates, deMinimisData, taxRates } from "./data-loader.js";
import { convertCurrencyWithRates, roundCurrency } from "./currency.js";
import { getLiveExchangeRates } from "./live-exchange-rates.js";
import { ok, err, type Result, type ServiceError } from "../utils/result.js";
import type { LandedCostInput, CostBreakdown } from "../schemas/landed-cost.js";

/**
 * Calculates the total landed cost for a cross-border shipment.
 *
 * Formula:
 *   CIF = declared_value + shipping_cost + insurance_cost
 *   duty = CIF × duty_rate  (if CIF > de minimis threshold)
 *   tax  = (CIF + duty) × tax_rate  (if CIF > tax threshold)
 *   total = declared_value + shipping + insurance + duty + tax
 *
 * Source: WCO guidelines on customs valuation (WTO Valuation Agreement, Article 1).
 * Most countries use CIF (Cost, Insurance, Freight) as the customs value basis.
 * Notable exception: US/CA use FOB — this simplification uses CIF universally.
 *
 * Uses live ECB exchange rates (cached 1hr) via Frankfurter API, with
 * automatic fallback to the static snapshot if the upstream is unreachable.
 *
 * Edge cases handled:
 * - De minimis exemptions (duty and/or tax waived below threshold)
 * - Zero-duty tariff chapters (e.g., electronics in US/EU under ITA)
 * - Missing country data falls back to sensible defaults
 * - Currency conversion for de minimis comparison
 */
export async function calculateLandedCost(
  input: LandedCostInput
): Promise<Result<CostBreakdown, ServiceError>> {
  const { origin_country, destination_country, hs_code, currency } = input;
  const declaredValue = input.declared_value;
  const shippingCost = input.shipping_cost ?? 0;
  const insuranceCost = input.insurance_cost ?? 0;

  // Extract HS chapter (first 2 digits) for duty rate lookup.
  // parseInt strips leading zeros deterministically ("09" → 9 → "9"),
  // matching the integer-keyed format in duty-rates.json.
  const hsChapter = String(parseInt(hs_code.substring(0, 2), 10));

  // Look up duty rate for destination country + HS chapter
  const countryDuties = dutyRates[destination_country];
  if (!countryDuties) {
    return err({
      code: "UNSUPPORTED_DESTINATION",
      message: `No duty rate data available for country '${destination_country}'`,
    });
  }

  const dutyRatePercent = countryDuties[hsChapter] ?? 0;

  // CIF value — the customs valuation basis
  const cifValue = roundCurrency(declaredValue + shippingCost + insuranceCost);

  // Fetch live exchange rates once per calculation (cached 1hr internally)
  const liveRates = await getLiveExchangeRates();

  // De minimis check — convert CIF to threshold currency if needed
  const deMinimis = deMinimisData[destination_country];
  let deMinimisApplied = false;
  let dutyAmount = 0;
  let taxAmount = 0;

  if (deMinimis) {
    const cifInThresholdCurrency = convertToThresholdCurrency(
      cifValue,
      currency,
      deMinimis.currency,
      liveRates
    );

    if (cifInThresholdCurrency !== null && cifInThresholdCurrency <= deMinimis.duty_threshold) {
      deMinimisApplied = true;
      dutyAmount = 0;
    } else {
      dutyAmount = roundCurrency(cifValue * (dutyRatePercent / 100));
    }

    // Tax threshold check — some countries waive tax independently of duty
    const taxExempt =
      cifInThresholdCurrency !== null && cifInThresholdCurrency <= deMinimis.tax_threshold;
    if (!taxExempt) {
      const tax = lookupTaxRate(destination_country);
      /** Tax is applied on (CIF + duty) — standard in most jurisdictions */
      taxAmount = roundCurrency((cifValue + dutyAmount) * (tax.rate / 100));
    }
  } else {
    dutyAmount = roundCurrency(cifValue * (dutyRatePercent / 100));
    const tax = lookupTaxRate(destination_country);
    taxAmount = roundCurrency((cifValue + dutyAmount) * (tax.rate / 100));
  }

  const tax = lookupTaxRate(destination_country);
  const totalLandedCost = roundCurrency(declaredValue + shippingCost + insuranceCost + dutyAmount + taxAmount);

  const breakdown: CostBreakdown = {
    declared_value: declaredValue,
    shipping_cost: shippingCost,
    insurance_cost: insuranceCost,
    cif_value: cifValue,
    duty_rate: dutyRatePercent,
    duty_amount: dutyAmount,
    tax_name: tax.name,
    tax_rate: tax.rate,
    tax_amount: taxAmount,
    total_landed_cost: totalLandedCost,
    currency,
    de_minimis_applied: deMinimisApplied,
    origin_country,
    destination_country,
    hs_code,
  };

  return ok(breakdown);
}

/**
 * Converts a value to the de minimis threshold currency.
 * Returns null if conversion is not possible (unsupported currency).
 */
function convertToThresholdCurrency(
  value: number,
  fromCurrency: string,
  thresholdCurrency: string,
  rates: Record<string, number>
): number | null {
  const result = convertCurrencyWithRates(value, fromCurrency, thresholdCurrency, rates);
  return result.ok ? result.value : null;
}

function lookupTaxRate(countryCode: string): { rate: number; name: string } {
  const entry = taxRates[countryCode];
  if (entry) {
    return { rate: entry.rate, name: entry.tax_name };
  }
  /** Default fallback — assume no tax if country not in dataset */
  return { rate: 0, name: "Tax" };
}
