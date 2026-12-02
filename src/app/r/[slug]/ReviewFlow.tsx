"use client";

import { useEffect, useRef, useState } from "react";
import { DICT } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

type Biz = {
  slug: string;
  name: string;
  personName: string | null;
  logo: string | null;
  googleUrl: string;
};

/** The whole page and every review suggestion are in English. */
const REVIEW_LANG: Lang = "en";
/** Successful AI generations per visit: first suggestions + star changes + "New suggestions". */
const MAX_GEN = 8;
/** Wait for the customer to settle on a star rating before regenerating. */
const DEBOUNCE_MS = 800;
/** Time to read the "how to paste" steps before Google opens by itself (only if the copy worked). */
const AUTO_OPEN_MS = 4000;

/* ---------------- tiny helpers (no deps, keeps the bundle small) ---------------- */

/** Fire-and-forget counter (Upstash via /api/count). sendBeacon survives the page navigating away. */
function count(body: { type: "scan"; slug: string } | { type: "redirect"; slug: string; rating: number }) {
  const data = JSON.stringify(body);
  try {
    if (navigator.sendBeacon?.("/api/count", new Blob([data], { type: "application/json" }))) return;
  } catch {}
  fetch("/api/count", { method: "POST", body: data, keepalive: true, headers: { "content-type": "application/json" } }).catch(() => {});
}

/**
 * Classic copy via a hidden, read-only textarea (the clipboard.js technique). Runs synchronously,
 * so it happens inside the tap itself — this is what works in in-app browsers (Google app / Lens,
 * WhatsApp, Instagram, Facebook) where navigator.clipboard is missing, blocked or never resolves.
 */
function execCopy(text: string): boolean {
  const active = document.activeElement as HTMLElement | null;
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", ""); // no keyboard pop-up
  ta.style.cssText = "position:fixed;top:0;left:-9999px;width:1px;height:1px;opacity:0;font-size:12pt;border:0;padding:0";
  document.body.appendChild(ta);
  let ok = false;
  try {
    ta.focus({ preventScroll: true });
    ta.select();
    ta.setSelectionRange(0, text.length); // iOS
    ok = document.execCommand("copy");
  } catch {}
  document.body.removeChild(ta);
  window.getSelection()?.removeAllRanges();
  active?.focus?.({ preventScroll: true });
  return ok;
}

/**
 * Copy with every method a phone might support:
 * 1) classic execCommand, synchronously inside the tap;
 * 2) the modern Clipboard API too — but with a time limit, because some in-app browsers
 *    return a promise that never settles (that used to freeze the page on "tap").
 */
async function copyText(text: string): Promise<boolean> {
  let ok = false;
  try {
    ok = execCopy(text);
  } catch {}
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    const modern = navigator.clipboard.writeText(text).then(
      () => true,
      () => false,
    );
    const timeout = new Promise<boolean>((r) => setTimeout(() => r(false), 900));
    ok = (await Promise.race([modern, timeout])) || ok;
  }
  return ok;
}

/* ---------------- icons ---------------- */

function Star({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-11 w-11" aria-hidden>
      <path
        d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"
        fill={filled ? "var(--accent)" : "none"}
        stroke={filled ? "var(--accent)" : "#cbd5e1"}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
      <path d={dir === "left" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ---------------- component ---------------- */

export default function ReviewFlow({ biz, brand }: { biz: Biz; brand: { name: string; url: string } }) {
  const t = DICT;

  const [rating, setRating] = useState(0);
  const [spokeWithPerson, setSpokeWithPerson] = useState(false);

  const [drafts, setDrafts] = useState<string[]>([]);
  const [slide, setSlide] = useState(0);
  const [loading, setLoading] = useState(false);
  const [gensLeft, setGensLeft] = useState(MAX_GEN);
  const [aiError, setAiError] = useState<"failed" | "rate_limited" | null>(null);

  /** "How to paste" sheet shown between copying and opening Google. */
  const [guide, setGuide] = useState<{ text: string; copied: boolean } | null>(null);
  const [recopied, setRecopied] = useState(false);
  const [counting, setCounting] = useState(false); // auto-open countdown running
  const autoOpen = useRef<ReturnType<typeof setTimeout> | null>(null);

  const draftsRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const reqId = useRef(0);
  const firstGen = useRef(true);
  const gensLeftRef = useRef(MAX_GEN);

  useEffect(() => {
    // Count one scan per visit (browser tab session), not per reload.
    const k = `scan:${biz.slug}`;
    try {
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, "1");
    } catch {}
    count({ type: "scan", slug: biz.slug });
  }, [biz.slug]);

  async function generate(input: { rating: number; services: string[]; lang: Lang; mentionPerson: boolean }) {
    if (gensLeftRef.current <= 0) return;
    const id = ++reqId.current;
    setLoading(true);
    setAiError(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug: biz.slug, notes: "", ...input }),
      });
      const data = (await res.json()) as { drafts?: unknown; error?: string };
      if (!res.ok) throw new Error(data.error === "rate_limited" ? "rate_limited" : "failed");
      const drafts = Array.isArray(data.drafts)
        ? data.drafts.slice(0, 3).filter((draft): draft is string => typeof draft === "string" && draft.trim().length > 0)
        : [];
      if (
        drafts.length < 3
      ) {
        throw new Error("failed");
      }
      if (id !== reqId.current) return; // a newer request superseded this one
      gensLeftRef.current -= 1;
      setGensLeft(gensLeftRef.current);
      setDrafts(drafts);
      setSlide(0);
      trackRef.current?.scrollTo({ left: 0 });
    } catch (e) {
      if (id === reqId.current) {
        setAiError(e instanceof Error && e.message === "rate_limited" ? "rate_limited" : "failed");
      }
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }

  // Auto-generate: immediately after the first star tap (general experience, no products),
  // then again if the customer changes the stars (debounced). Reviews are always in English;
  // the page is English-only.
  useEffect(() => {
    if (rating === 0) return;
    const delay = firstGen.current ? 0 : DEBOUNCE_MS;
    firstGen.current = false;
    const timer = setTimeout(
      () => generate({ rating, services: [], lang: REVIEW_LANG, mentionPerson: spokeWithPerson }),
      delay,
    );
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rating, spokeWithPerson]);

  function rate(n: number) {
    if (rating === 0) setTimeout(() => draftsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
    setRating(n);
  }

  /* carousel: one suggestion at a time, swipe or arrows */
  function onTrackScroll() {
    const el = trackRef.current;
    if (el) setSlide(Math.round(el.scrollLeft / el.clientWidth));
  }
  function goTo(i: number) {
    const el = trackRef.current;
    if (!el) return;
    const n = Math.max(0, Math.min(drafts.length - 1, i));
    el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
    setSlide(n);
  }

  function goToGoogle() {
    if (rating >= 1) count({ type: "redirect", slug: biz.slug, rating });
    window.location.href = biz.googleUrl;
  }

  function cancelAutoOpen() {
    if (autoOpen.current) clearTimeout(autoOpen.current);
    autoOpen.current = null;
    setCounting(false);
  }

  /**
   * Copy → "how to paste" sheet → Google. Same for every rating (no gating).
   * Google never lets a site fill its review box, so the customer must long-press + Paste there;
   * the sheet tells them exactly that before Google opens.
   */
  async function copyAndGo(review: string) {
    if (guide) return;
    review = review.trim();
    if (!review) return goToGoogle(); // nothing to paste
    const copied = await copyText(review);
    setGuide({ text: review, copied });
    cancelAutoOpen();
    if (copied) {
      autoOpen.current = setTimeout(goToGoogle, AUTO_OPEN_MS);
      setCounting(true);
    }
  }

  /** "Open Google" in the sheet: copy once more inside this tap (some phones drop the first copy), then go. */
  async function openGoogleNow() {
    cancelAutoOpen();
    if (guide?.copied) await copyText(guide.text);
    goToGoogle();
  }

  /** "Copy again" in the sheet: a fresh tap = a fresh chance to copy on stubborn phones. */
  async function copyAgain() {
    if (!guide) return;
    cancelAutoOpen(); // customer is interacting — let them tap Open Google themselves
    const ok = await copyText(guide.text);
    if (ok) {
      setGuide({ ...guide, copied: true });
      setRecopied(true);
      setTimeout(() => setRecopied(false), 2000);
    }
  }

  function closeGuide() {
    cancelAutoOpen();
    setGuide(null);
  }

  // Coming back from Google with the back button: don't leave the sheet counting down.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      if (autoOpen.current) clearTimeout(autoOpen.current);
      autoOpen.current = null;
      setGuide(null);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  /** Tapping a suggestion = copy it + open Google (one tap). */
  function pickDraft(d: string) {
    copyAndGo(d);
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pb-6">
      {/* Header */}
      <header className="pt-8">
        <div className="flex flex-col items-center text-center">
          {biz.logo ? (
            <img
              src={biz.logo}
              alt=""
              width={76}
              height={76}
              className="h-[76px] w-[76px] rounded-full border-2 border-accent bg-white object-cover p-0.5"
            />
          ) : (
            <div className="flex h-[76px] w-[76px] items-center justify-center rounded-full border-2 border-accent bg-brand text-3xl font-semibold text-white">
              {biz.name.charAt(0)}
            </div>
          )}
          <h1 className="mt-3 text-[22px] font-semibold leading-tight text-brand">{biz.name}</h1>
          <p className="mt-1 text-sm text-gray-600">{t.tagline}</p>
          <div className="mt-3 h-px w-16 bg-accent" />
        </div>
      </header>

      <section className="mt-5 rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
        {/* Stars */}
        <p className="text-center text-[15px] font-medium">{t.rateTitle}</p>
        <div className="mt-2 flex justify-center gap-0.5" role="radiogroup" aria-label={t.rateTitle}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} – ${t.stars[n - 1]}`}
              onClick={() => rate(n)}
              className="flex h-14 w-14 items-center justify-center rounded-full transition-transform active:scale-90"
            >
              <Star filled={n <= rating} />
            </button>
          ))}
        </div>
        <p className="h-5 text-center text-sm font-medium text-brand" aria-live="polite">
          {rating ? t.stars[rating - 1] : ""}
        </p>
        {biz.personName && (
          <label className="mt-1 flex items-center justify-center gap-2 text-sm text-gray-600">
            <input
              type="checkbox"
              checked={spokeWithPerson}
              onChange={(event) => setSpokeWithPerson(event.target.checked)}
              className="h-4 w-4 accent-brand"
            />
            I spoke with {biz.personName} during my visit
          </label>
        )}

        {/* Suggestions — auto-generated right after the stars */}
        {rating > 0 && (
          <div ref={draftsRef} className="rise mt-3 scroll-mt-4" aria-busy={loading}>
            <p className="text-center text-xs text-gray-500" aria-live="polite">
              {loading ? (drafts.length ? t.updating : t.writing) : drafts.length ? t.pick : ""}
            </p>

            {aiError && drafts.length > 0 && (
              <p role="status" className="mt-2 text-center text-sm text-amber-800">
                {aiError === "rate_limited" ? t.suggestionsLimited : t.suggestionsFailed}
              </p>
            )}

            {drafts.length === 0 && loading && (
              <div className="mt-2 rounded-xl border border-[color-mix(in_srgb,var(--accent)_45%,transparent)] bg-[color-mix(in_srgb,var(--accent)_7%,white)] p-4">
                <p className="text-center text-sm font-medium text-brand">✨ {t.writing}</p>
                <div className="mt-3 space-y-2">
                  {[100, 92, 96, 60].map((w) => (
                    <div key={w} className="h-3 animate-pulse rounded-full bg-black/[0.07]" style={{ width: `${w}%` }} />
                  ))}
                </div>
              </div>
            )}

            {drafts.length > 0 && (
              <div className={`relative mt-2 transition-opacity ${loading ? "opacity-50" : ""}`}>
                <div ref={trackRef} onScroll={onTrackScroll} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto">
                  {drafts.map((d, i) => (
                    <div key={i} className="w-full shrink-0 snap-center px-7">
                      <button
                        type="button"
                        onClick={() => pickDraft(d)}
                        disabled={loading}
                        className="min-h-[132px] w-full rounded-xl border border-[color-mix(in_srgb,var(--brand)_35%,transparent)] bg-white p-4 text-left text-[15px] leading-relaxed text-gray-800 shadow-sm transition-colors active:bg-[color-mix(in_srgb,var(--accent)_10%,white)]"
                      >
                        {d}
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => goTo(slide - 1)}
                  disabled={slide === 0}
                  aria-label={t.prev}
                  className="absolute left-0 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-white text-brand shadow-sm disabled:opacity-30"
                >
                  <Chevron dir="left" />
                </button>
                <button
                  type="button"
                  onClick={() => goTo(slide + 1)}
                  disabled={slide >= drafts.length - 1}
                  aria-label={t.next}
                  className="absolute right-0 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-black/10 bg-white text-brand shadow-sm disabled:opacity-30"
                >
                  <Chevron dir="right" />
                </button>
              </div>
            )}

            {/* AI down: the customer can still review on Google (same for every rating — no gating) */}
            {aiError && !loading && drafts.length === 0 && (
              <div className="mt-3 space-y-2">
                <p role="status" className="text-center text-sm text-amber-800">
                  {aiError === "rate_limited" ? t.suggestionsLimited : t.suggestionsFailed}
                </p>
                {aiError !== "rate_limited" && gensLeft > 0 && (
                  <button
                    type="button"
                    onClick={() => generate({ rating, services: [], lang: REVIEW_LANG, mentionPerson: spokeWithPerson })}
                    className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-brand font-medium text-brand"
                  >
                    {t.tryAgain}
                  </button>
                )}
                <button
                  type="button"
                  onClick={goToGoogle}
                  className="flex min-h-[56px] w-full items-center justify-center rounded-xl bg-[#1a73e8] text-[17px] font-semibold text-white shadow-md active:scale-[0.98]"
                >
                  {t.openGoogle}
                </button>
              </div>
            )}

            {drafts.length > 0 && (
              <div className="mt-2 flex items-center justify-between">
                <div className="flex gap-1.5 pl-7" aria-hidden>
                  {drafts.map((_, i) => (
                    <span key={i} className={`h-1.5 rounded-full transition-all ${i === slide ? "w-4 bg-brand" : "w-1.5 bg-black/20"}`} />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => generate({ rating, services: [], lang: REVIEW_LANG, mentionPerson: spokeWithPerson })}
                  disabled={loading || gensLeft <= 0}
                  className="py-1.5 text-sm text-brand underline underline-offset-4 disabled:text-gray-400 disabled:no-underline"
                >
                  ↻ {t.regen} ({gensLeft} {t.regenLeft})
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      <footer className="mt-auto pt-8 text-center text-xs text-gray-500">
        {t.poweredBy}{" "}
        <a href={brand.url} className="underline underline-offset-2" target="_blank" rel="noopener">
          {brand.name}
        </a>
      </footer>

      {/* How-to-paste sheet: shown after copying, before Google opens */}
      {guide && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50" role="dialog" aria-modal="true" aria-labelledby="guide-title">
          <div className="rise w-full max-w-md rounded-t-3xl bg-white px-5 pb-6 pt-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <p
                id="guide-title"
                role="status"
                className={`text-[17px] font-semibold ${guide.copied ? "text-green-700" : "text-amber-800"}`}
              >
                {guide.copied ? t.guideCopied : t.guideFail}
              </p>
              <button
                type="button"
                onClick={closeGuide}
                aria-label={t.close}
                className="-mr-2 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xl text-gray-500"
              >
                ×
              </button>
            </div>

            {/* The review itself — long-press to copy by hand if the automatic copy failed */}
            <p
              onPointerDown={cancelAutoOpen}
              className={`mt-3 max-h-28 select-all overflow-y-auto rounded-xl p-3 text-sm leading-relaxed ${
                guide.copied ? "bg-gray-50 text-gray-600" : "border-2 border-amber-400 bg-amber-50 text-gray-900"
              }`}
            >
              {guide.text}
            </p>
            <button
              type="button"
              onClick={copyAgain}
              className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-brand text-[15px] font-medium text-brand active:scale-[0.98]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <rect x="9" y="9" width="11" height="11" rx="2" />
                <path d="M5 15V5a2 2 0 0 1 2-2h8" />
              </svg>
              {recopied ? t.copiedShort : t.copyAgain}
            </button>

            <p className="mt-4 text-[15px] font-medium">{t.guideTitle}</p>
            <ol className="mt-2 space-y-2">
              {t.guideSteps.map((s, i) => (
                <li key={i} className="flex items-start gap-3 text-[15px] leading-snug">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-semibold text-white">
                    {i + 1}
                  </span>
                  <span className={i === 1 || i === 2 ? "font-semibold" : ""}>{s}</span>
                </li>
              ))}
            </ol>

            <button
              type="button"
              onClick={openGoogleNow}
              className="mt-5 flex min-h-[56px] w-full items-center justify-center rounded-xl bg-[#1a73e8] text-[17px] font-semibold text-white shadow-md active:scale-[0.98]"
            >
              {guide.copied ? t.openGoogle : t.iCopied}
            </button>
            {guide.copied && counting && (
              <div className="mt-3">
                <div className="h-1 overflow-hidden rounded-full bg-gray-100">
                  <div className="drain h-full origin-left bg-[#1a73e8]" style={{ animationDuration: `${AUTO_OPEN_MS}ms` }} />
                </div>
                <p className="mt-1 text-center text-xs text-gray-500">{t.opensIn}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
