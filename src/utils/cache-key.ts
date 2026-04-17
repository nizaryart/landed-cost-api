/**
 * Generates deterministic cache keys from request parameters.
 * Uses sorted JSON serialization + SHA-256 hashing for consistency.
 */
export async function buildCacheKey(
  prefix: string,
  params: Record<string, unknown>
): Promise<string> {
  const sorted = JSON.stringify(sortObjectKeys(params));
  const hash = await sha256(sorted);
  return `${prefix}:${hash}`;
}

function sortObjectKeys(obj: Record<string, unknown>): Record<string, unknown> {
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(obj).sort()) {
    const val = obj[key];
    if (val !== null && typeof val === "object" && !Array.isArray(val)) {
      sorted[key] = sortObjectKeys(val as Record<string, unknown>);
    } else {
      sorted[key] = val;
    }
  }
  return sorted;
}

async function sha256(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}
