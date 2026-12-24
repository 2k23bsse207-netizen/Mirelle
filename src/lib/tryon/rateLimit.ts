interface RateLimitEntry {
  timestamps: number[];
}

const WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_REQUESTS_PER_WINDOW = 10;

// In-memory per-instance sliding window store (resets on cold start).
const buckets = new Map<string, RateLimitEntry>();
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

export function checkTryOnRateLimit(clientKey: string): {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
} {
  const now = Date.now();
  pruneOldEntries(now);

  const cutoff = now - WINDOW_MS;
  const existing = buckets.get(clientKey);
  const activeTimestamps = existing
    ? existing.timestamps.filter((ts) => ts > cutoff)
    : [];

  if (activeTimestamps.length >= MAX_REQUESTS_PER_WINDOW) {
    const oldest = activeTimestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000));
    buckets.set(clientKey, { timestamps: activeTimestamps });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec,
    };
  }

  activeTimestamps.push(now);
  buckets.set(clientKey, { timestamps: activeTimestamps });

  return {
    allowed: true,
    remaining: Math.max(0, MAX_REQUESTS_PER_WINDOW - activeTimestamps.length),
    retryAfterSec: 0,
  };
}
