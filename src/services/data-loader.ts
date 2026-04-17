import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = resolve(__dirname, "../data");

function loadJson<T>(filename: string): T {
  const raw = readFileSync(resolve(dataDir, filename), "utf-8");
  return JSON.parse(raw) as T;
}

interface HsCodeEntry {
  code: string;
  description: string;
  section: string;
  chapter: number;
}

interface DeMinimisEntry {
  duty_threshold: number;
  tax_threshold: number;
  currency: string;
  notes: string;
}

interface TaxRateEntry {
  rate: number;
  tax_name: string;
  notes: string;
}

type DutyRates = Record<string, Record<string, number>>;
type ExchangeRates = Record<string, number>;
type CountryCurrencies = Record<string, string>;
type DeMinimisData = Record<string, DeMinimisEntry>;
type TaxRatesData = Record<string, TaxRateEntry>;

/** HS code lookup table — loaded once at startup */
export const hsCodes: ReadonlyArray<HsCodeEntry> = loadJson<HsCodeEntry[]>("hs-codes.json");

/** Duty rates by country → HS chapter */
export const dutyRates: Readonly<DutyRates> = loadJson<DutyRates>("duty-rates.json");

/** De minimis thresholds by country */
export const deMinimisData: Readonly<DeMinimisData> = loadJson<DeMinimisData>("de-minimis.json");

/** VAT/GST/Sales tax rates by country */
export const taxRates: Readonly<TaxRatesData> = loadJson<TaxRatesData>("tax-rates.json");

/** Exchange rates (currency → USD) */
export const exchangeRates: Readonly<ExchangeRates> = loadJson<ExchangeRates>("exchange-rates.json");

/** Country → currency mapping */
export const countryCurrencies: Readonly<CountryCurrencies> = loadJson<CountryCurrencies>("country-currencies.json");

export type { HsCodeEntry, DeMinimisEntry, TaxRateEntry };
