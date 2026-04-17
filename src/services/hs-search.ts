import { hsCodes, type HsCodeEntry } from "./data-loader.js";
import { ok, type Result, type ServiceError } from "../utils/result.js";

interface ScoredHsCode extends HsCodeEntry {
  score: number;
}

/**
 * Fuzzy search over HS codes by product description or partial code.
 *
 * Scoring algorithm:
 * 1. Exact code prefix match → score 1.0
 * 2. All query tokens found in description → score based on token coverage
 * 3. Partial token matches → reduced score
 *
 * Results are sorted by score descending, then by code ascending for ties.
 *
 * @param query - Search string (product description or partial HS code)
 * @param limit - Maximum results to return
 */
export function searchHsCodes(
  query: string,
  limit: number
): Result<ScoredHsCode[], ServiceError> {
  const normalizedQuery = query.toLowerCase().trim();
  const tokens = normalizedQuery.split(/\s+/).filter((t) => t.length > 0);

  const scored: ScoredHsCode[] = [];

  for (const entry of hsCodes) {
    const score = calculateScore(entry, normalizedQuery, tokens);
    if (score > 0) {
      scored.push({ ...entry, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.code.localeCompare(b.code);
  });

  return ok(scored.slice(0, limit));
}

function calculateScore(
  entry: HsCodeEntry,
  query: string,
  tokens: ReadonlyArray<string>
): number {
  const desc = entry.description.toLowerCase();
  const code = entry.code;

  // Exact code match or prefix match — highest priority
  if (code === query || code.startsWith(query)) {
    return 1.0;
  }

  // Check if query looks like a code fragment (digits and dots)
  if (/^[\d.]+$/.test(query)) {
    if (code.includes(query)) return 0.9;
    return 0;
  }

  // Token-based description matching
  if (tokens.length === 0) return 0;

  let matchedTokens = 0;
  let partialScore = 0;

  for (const token of tokens) {
    if (desc.includes(token)) {
      matchedTokens++;
    } else {
      // Check for partial match (at least 3 chars)
      if (token.length >= 3 && desc.split(/\s+/).some((w) => w.startsWith(token))) {
        partialScore += 0.3;
      }
    }
  }

  const fullMatchRatio = matchedTokens / tokens.length;
  const totalScore = (fullMatchRatio * 0.8) + (partialScore / tokens.length * 0.2);

  /** Minimum threshold to filter noise — 30% match required */
  const MIN_RELEVANCE_THRESHOLD = 0.3;
  return totalScore >= MIN_RELEVANCE_THRESHOLD ? roundScore(totalScore) : 0;
}

function roundScore(score: number): number {
  return Math.round(score * 1000) / 1000;
}
