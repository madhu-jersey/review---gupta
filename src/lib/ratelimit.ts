import "server-only";
import { createHash } from "crypto";
import { redisConfigured, redisPipeline } from "./redis";

export function clientIp(headers: Headers) {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
}

/** Hash the IP so raw addresses are never stored. */
export function ipKey(scope: string, ip: string) {
  const salt = process.env.RATE_LIMIT_SALT || "review-assistant";
  return `rl:${scope}:${createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32)}`;
}

// In-memory fallback: per server instance only (good enough for local dev / low traffic).
const memory = new Map<string, { count: number; resetAt: number }>();

function memoryHit(key: string, limit: number, windowSeconds: number) {
  const now = Date.now();
  if (memory.size > 5000) for (const [k, v] of memory) if (v.resetAt < now) memory.delete(k);
  const cur = memory.get(key);
  if (!cur || cur.resetAt < now) {
    memory.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return true;
  }
  cur.count++;
  return cur.count <= limit;
}

/**
 * Fixed-window rate limit. Uses Upstash Redis when configured (shared across all
 * Vercel instances), otherwise in-memory. Returns true if allowed. Falls back to memory on store errors.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  if (!redisConfigured()) return memoryHit(key, limit, windowSeconds);
  try {
    const out = await redisPipeline([
      ["INCR", key],
      ["EXPIRE", key, windowSeconds, "NX"],
    ]);
    return Number(out?.[0]) <= limit;
  } catch (e) {
    console.error("rateLimit store error", e);
    return memoryHit(key, limit, windowSeconds);
  }
}
