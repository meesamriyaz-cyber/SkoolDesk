/**
 * Lightweight zero-dependency in-memory rate limiter with bounded storage.
 * Tracks sliding-window attempts per key to protect login, activation, and password routes.
 */

const MAX_BUCKETS = 10000;
const buckets = new Map();

function pruneExpired(now) {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, entry] of buckets.entries()) {
    if (entry.resetAt <= now) {
      buckets.delete(key);
    }
  }
  if (buckets.size >= MAX_BUCKETS) {
    // Evict oldest keys if still above cap
    const overflow = buckets.size - Math.floor(MAX_BUCKETS * 0.8);
    let removed = 0;
    for (const key of buckets.keys()) {
      buckets.delete(key);
      removed += 1;
      if (removed >= overflow) break;
    }
  }
}

export function getClientIp(req) {
  const ip = typeof req?.ip === 'string' && req.ip.trim() ? req.ip.trim() : '';
  return ip || req?.socket?.remoteAddress || 'unknown';
}

export function getRateLimitStatus(key, { maxAttempts, windowMs }) {
  const now = Date.now();
  const entry = buckets.get(key);
  if (!entry || entry.resetAt <= now) {
    return { allowed: true, remaining: maxAttempts, retryAfterSec: 0 };
  }
  if (entry.count >= maxAttempts) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSec };
  }
  return { allowed: true, remaining: maxAttempts - entry.count, retryAfterSec: 0 };
}

export function recordRateLimitHit(key, { windowMs }) {
  const now = Date.now();
  pruneExpired(now);
  const entry = buckets.get(key);
  if (!entry || entry.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return 1;
  }
  entry.count += 1;
  return entry.count;
}

export function clearRateLimitKey(key) {
  buckets.delete(key);
}

export function sendRateLimited(res, retryAfterSec, message) {
  res.setHeader('Retry-After', String(retryAfterSec));
  const mins = Math.max(1, Math.ceil(retryAfterSec / 60));
  return res.status(429).json({
    error: message || `Too many attempts. Please wait about ${mins} minute${mins === 1 ? '' : 's'} and try again.`,
  });
}
