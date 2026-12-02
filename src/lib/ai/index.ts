import "server-only";
import { z } from "zod";
import { AiHttpError, providerChain } from "./providers";
import { NAME_PLACEHOLDER, type DraftInput } from "./prompt";
import type { Lang } from "../types";

const DraftsSchema = z.object({
  drafts: z.array(z.string().trim().min(5).max(800)).min(3),
});

/** Whole generation must finish well inside the route's 30 s limit — a customer is waiting. */
const TOTAL_BUDGET_MS = 20_000;
const ATTEMPT_TIMEOUT_MS = 12_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const TELUGU = /[ఀ-౿]/g;
const DEVANAGARI = /[ऀ-ॿ]/g;
/** Scripts that must never appear (CJK, kana, hangul, Arabic, Cyrillic, other Indic scripts…). */
const FOREIGN = /[Ѐ-ӿ؀-ۿঀ-௿ಀ-෿฀-࿿぀-ヿ㐀-鿿가-힯]/;
const REPEAT = /(.)\1{5,}/u; // the same character 6+ times in a row = degenerate output
/** Phrases that make a review read as AI-written — the prompt bans them, this enforces it. */
const AI_TELLS =
  /\b(i left feeling|made me feel|truly|genuinely|genuine|seamless|hassle[- ]free|top[- ]notch|impeccable|delightful|exceptional|ambien[cs]e|in good hands|at ease|every step of the way|look no further)\b/i;

class BadDraft extends Error {}

/** Typography no one types on a phone keyboard → what they would actually type. */
function phoneTypography(s: string) {
  return s
    .replace(/\s*[—–]\s*/g, ", ") // em/en dashes read as "AI"; a comma is what people use
    .replace(/[‘’‛′]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[‐‑‒]/g, "-") // unicode hyphens
    .replace(/\s*;\s*/g, ", ") // semicolons are rare in phone-typed reviews
    .replace(/…/g, "...")
    .replace(/ /g, " ")
    .replace(/,\s*,/g, ",")
    .replace(/\s+([,.!?])/g, "$1");
}

/** Swap in the real name and reject anything that isn't a clean review in the right language. */
function finalize(raw: string, lang: Lang, businessName: string): string {
  let s = raw.split(NAME_PLACEHOLDER).join(businessName);
  s = phoneTypography(s);
  s = s.replace(/#\w+/g, "").replace(/\s{2,}/g, " ").trim();
  if (/[{}]/.test(s)) throw new BadDraft("leftover placeholder");
  if (FOREIGN.test(s)) throw new BadDraft("foreign script");
  if (REPEAT.test(s)) throw new BadDraft("repeated characters");
  if (lang === "en" && AI_TELLS.test(s)) throw new BadDraft(`AI-sounding phrase: ${s.match(AI_TELLS)?.[0]}`);
  const letters = s.replace(/[^\p{L}]/gu, "").length || 1;
  const te = (s.match(TELUGU) ?? []).length;
  const hi = (s.match(DEVANAGARI) ?? []).length;
  if (lang === "te" && (te / letters < 0.6 || hi > 0)) throw new BadDraft("not Telugu");
  if (lang === "hi" && (hi / letters < 0.6 || te > 0)) throw new BadDraft("not Hindi");
  if (lang === "en" && te + hi > 0) throw new BadDraft("not English");
  return s;
}

/**
 * Tries each provider in order. A busy provider (429/5xx) gets one quick retry, then we move on
 * to the next one; a bad response (bad JSON, wrong shape, failed quality check) is retried once
 * on the same provider. Non-retriable HTTP errors (bad key, unknown model) skip straight to the next.
 */
export async function generateDrafts(input: DraftInput): Promise<string[]> {
  const chain = providerChain();
  if (!chain.length) throw new Error("No AI provider configured (set GROQ_API_KEY, GEMINI_API_KEY or ANTHROPIC_API_KEY)");
  const deadline = Date.now() + TOTAL_BUDGET_MS;
  const errors: string[] = [];

  for (const p of chain) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const left = deadline - Date.now();
      if (left < 1500) break;
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), Math.min(ATTEMPT_TIMEOUT_MS, left));
      try {
        const parsed = DraftsSchema.parse(await p.run(input, ctrl.signal));
        return parsed.drafts.slice(0, 3).map((d) => finalize(d, input.lang, input.businessName));
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        errors.push(`${p.name}#${attempt + 1}: ${msg.slice(0, 160)}`);
        if (e instanceof AiHttpError && !e.retriable) break; // e.g. 400/401/404 → next provider
        if (attempt === 0) await sleep(e instanceof AiHttpError ? 700 : 0); // short backoff when busy
      } finally {
        clearTimeout(timer);
      }
    }
  }
  throw new Error(`AI generation failed — ${errors.join(" | ")}`);
}
