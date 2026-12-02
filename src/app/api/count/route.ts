import { z } from "zod";
import { getBusiness } from "@/lib/business";
import { clientIp, ipKey, rateLimit } from "@/lib/ratelimit";
import { COUNTER_TTL_SECONDS, monthKey, redirectKey, redisConfigured, redisPipeline, scanKey } from "@/lib/redis";

export const dynamic = "force-dynamic";

const Body = z.discriminatedUnion("type", [
  z.object({ type: z.literal("scan"), slug: z.string().max(80) }),
  z.object({ type: z.literal("redirect"), slug: z.string().max(80), rating: z.number().int().min(1).max(5) }),
]);

const done = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  let body: z.infer<typeof Body>;
  try {
    // sendBeacon posts the JSON as a Blob; read as text to be content-type agnostic.
    body = Body.parse(JSON.parse(await req.text()));
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!getBusiness(body.slug)) return new Response(null, { status: 404 });
  if (!redisConfigured()) return done(); // counting disabled without Upstash

  // Keeps one phone from inflating the numbers.
  if (!(await rateLimit(ipKey("cnt", clientIp(req.headers)), 30, 3600))) return new Response(null, { status: 429 });

  const month = monthKey();
  const key = body.type === "scan" ? scanKey(body.slug, month) : redirectKey(body.slug, month, body.rating);
  try {
    await redisPipeline([
      ["INCR", key],
      ["EXPIRE", key, COUNTER_TTL_SECONDS, "NX"],
    ]);
  } catch (e) {
    console.error("count failed", e instanceof Error ? e.message : e);
  }
  return done();
}
