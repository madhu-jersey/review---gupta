import { NextResponse } from "next/server";
import { z } from "zod";
import { generateDrafts } from "@/lib/ai";
import { getBusiness } from "@/lib/business";
import { clientIp, ipKey, rateLimit } from "@/lib/ratelimit";
import { LANGS } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const Body = z.object({
  slug: z.string().min(1).max(80).regex(/^[a-z0-9-]+$/),
  rating: z.number().int().min(1).max(5),
  services: z.array(z.string().max(40)).max(20).default([]),
  notes: z.string().max(500).default(""),
  mentionPerson: z.boolean().default(false),
  lang: z.enum(LANGS),
});

const noStore = { "Cache-Control": "no-store" };

export async function POST(req: Request) {
  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "invalid_input" }, { status: 400, headers: noStore });
  }

  const biz = getBusiness(body.slug);
  if (!biz || !biz.isActive) return NextResponse.json({ error: "not_found" }, { status: 404, headers: noStore });

  // Mobile-carrier IPs are often shared by many customers; allow normal shop traffic.
  const allowed = await rateLimit(ipKey("gen", clientIp(req.headers)), 30, 3600);
  if (!allowed) return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: noStore });

  // Only accept service ids that belong to this business; the model gets English labels.
  const services = biz.services.filter((s) => body.services.includes(s.id)).map((s) => s.en);

  try {
    // Customer notes go to the model only — nothing is stored or cached.
    const drafts = await generateDrafts({
      businessName: biz.name,
      city: biz.city,
      category: biz.category,
      rating: body.rating,
      services,
      // Keep the person out of `notes`: non-empty notes switch the prompt to "specific" mode,
      // which drops the no-products rule. The prompt handles the person separately.
      notes: body.notes,
      personName: biz.personName,
      personMentionConfirmed: body.mentionPerson && Boolean(biz.personName),
      lang: "en", // reviews are English-only (the page's language switch only translates the UI)
    });
    return NextResponse.json({ drafts }, { headers: noStore });
  } catch (e) {
    console.error("generate failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "ai_failed" }, { status: 502, headers: noStore });
  }
}
