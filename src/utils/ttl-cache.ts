/**
 * Generic in-memory TTL cache.
 * Used to avoid hitting external APIs on every request.
 *
 * In production, replace with Upstash Redis for shared state
 * across edge workers. The interface stays the same.
 */
interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export function createTtlCache<T>() {
  const store = new Map<string, CacheEntry<T>>();

  return {
    get(key: string): T | undefined {
      const entry = store.get(key);
      if (!entry) return undefined;
      if (Date.now() >= entry.expiresAt) {
        store.delete(key);
        return undefined;
      }
      return entry.value;
    },

    set(key: string, value: T, ttlMs: number): void {
      store.set(key, { value, expiresAt: Date.now() + ttlMs });
    },

    has(key: string): boolean {
      const entry = store.get(key);
      if (!entry) return false;
      if (Date.now() >= entry.expiresAt) {
        store.delete(key);
        return false;
      }
      return true;
    },

    clear(): void {
      store.clear();
    },
  };
}
