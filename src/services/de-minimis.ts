import { deMinimisData, type DeMinimisEntry } from "./data-loader.js";
import { ok, err, type Result, type ServiceError } from "../utils/result.js";

interface DeMinimisInfo extends DeMinimisEntry {
  country_code: string;
}

/**
 * Looks up the de minimis (duty-free) threshold for a given country.
 *
 * De minimis thresholds define the value below which imported goods
 * are exempt from customs duties and/or import taxes. These thresholds
 * vary significantly by country (e.g., US$800 vs India's $0).
 *
 * Source: Global Express Association de minimis database,
 * national customs authority publications.
 *
 * @param countryCode - ISO 3166-1 alpha-2 country code
 */
export function getDeMinimis(
  countryCode: string
): Result<DeMinimisInfo, ServiceError> {
  const entry = deMinimisData[countryCode.toUpperCase()];

  if (!entry) {
    return err({
      code: "UNSUPPORTED_COUNTRY",
      message: `No de minimis data available for country '${countryCode}'`,
      details: {
        supported_countries: Object.keys(deMinimisData).filter((k) => k !== "_comment"),
      },
    });
  }

  return ok({
    country_code: countryCode.toUpperCase(),
    ...entry,
  });
}

/**
 * Returns all supported countries with de minimis data.
 * Useful for discovery and validation.
 */
export function listDeMinimisCountries(): string[] {
  return Object.keys(deMinimisData).filter((k) => k !== "_comment");
}
