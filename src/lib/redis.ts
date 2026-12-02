import "server-only";

/** Minimal Upstash Redis REST client (no SDK). Returns null when Upstash isn't configured. */
export function redisConfigured() {
  return !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
}

type Cmd = (string | number)[];

export async function redisPipeline(cmds: Cmd[]): Promise<unknown[] | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(cmds.map((c) => c.map(String))),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Upstash ${res.status}`);
  const out = (await res.json()) as { result?: unknown; error?: string }[];
  return out.map((r) => r.result ?? null);
}

/** "YYYY-MM" in India time; offset -1 = last month. */
export function monthKey(offset = 0) {
  const d = new Date(Date.now() + 5.5 * 3600 * 1000);
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + offset);
  return d.toISOString().slice(0, 7);
}

export const scanKey = (slug: string, month: string) => `scans:${slug}:${month}`;
export const redirectKey = (slug: string, month: string, rating: number) => `redirects:${slug}:${month}:${rating}`;

/** Counters are kept ~13 months, then Redis drops them. */
export const COUNTER_TTL_SECONDS = 400 * 24 * 3600;
