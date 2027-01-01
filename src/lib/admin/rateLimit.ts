interface RateLimitEntry {
  timestamps: number[];
}

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS = 8;

const globalStore = globalThis as typeof globalThis & {
  __mirelleAdminRateBuckets?: Map<string, RateLimitEntry>;
};

const buckets = (globalStore.__mirelleAdminRateBuckets ??= new Map<string, RateLimitEntry>());
let lastPruneAt = Date.now();

function pruneOldEntries(now: number): void {
  if (now - lastPruneAt < 60_000) return;
  lastPruneAt = now;
  const cutoff = now - WINDOW_MS;
  for (const [key, entry] of buckets.entries()) {
    const active = entry.timestamps.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      buckets.delete(key);
    } else {
      entry.timestamps = active;
    }
  }
}

export function checkAdminAuthRateLimit(clientKey: string): {
  allowed: boolean;
  retryAfterSec: number;
} {
  const now = Date.now();
  pruneOldEntries(now);

  const cutoff = now - WINDOW_MS;
  const existing = buckets.get(clientKey);
  const activeTimestamps = existing
    ? existing.timestamps.filter((ts) => ts > cutoff)
    : [];

  if (activeTimestamps.length >= MAX_ATTEMPTS) {
    const oldest = activeTimestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000));
    buckets.set(clientKey, { timestamps: activeTimestamps });
    return { allowed: false, retryAfterSec };
  }

  activeTimestamps.push(now);
  buckets.set(clientKey, { timestamps: activeTimestamps });
  return { allowed: true, retryAfterSec: 0 };
}

export function resetAdminAuthRateLimit(clientKey: string): void {
  buckets.delete(clientKey);
}
