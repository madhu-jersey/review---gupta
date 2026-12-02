import { notFound } from "next/navigation";
import { adminKeyOk } from "@/lib/adminKey";
import { getBusiness } from "@/lib/business";
import { monthKey, redirectKey, redisConfigured, redisPipeline, scanKey } from "@/lib/redis";

// Owner-facing numbers. Only reachable with ?key=<PRINT_KEY>.
export const dynamic = "force-dynamic";

const STARS = [5, 4, 3, 2, 1] as const;

type MonthStats = { month: string; scans: number; redirects: Record<number, number>; totalRedirects: number };

async function load(slug: string): Promise<MonthStats[] | null> {
  const months = [monthKey(0), monthKey(-1)];
  const keys = months.flatMap((m) => [scanKey(slug, m), ...STARS.map((r) => redirectKey(slug, m, r))]);
  const out = await redisPipeline([["MGET", ...keys]]);
  if (!out) return null;
  const vals = (out[0] as (string | null)[]).map((v) => Number(v ?? 0));
  return months.map((month, i) => {
    const base = i * 6;
    const redirects = Object.fromEntries(STARS.map((r, j) => [r, vals[base + 1 + j]])) as Record<number, number>;
    return { month, scans: vals[base], redirects, totalRedirects: STARS.reduce((s, r) => s + redirects[r], 0) };
  });
}

function monthLabel(m: string) {
  return new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
}

function MonthCard({ s, title, color, accent }: { s: MonthStats; title: string; color: string; accent: string }) {
  const max = Math.max(1, ...STARS.map((r) => s.redirects[r]));
  const avg = s.totalRedirects ? STARS.reduce((sum, r) => sum + r * s.redirects[r], 0) / s.totalRedirects : 0;
  return (
    <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
      <p className="text-xs uppercase tracking-wide text-gray-500">{title}</p>
      <h2 className="text-lg font-semibold">{monthLabel(s.month)}</h2>

      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        <div>
          <p className="text-2xl font-semibold tabular-nums" style={{ color }}>{s.scans}</p>
          <p className="text-xs text-gray-500">Scans</p>
        </div>
        <div>
          <p className="text-2xl font-semibold tabular-nums" style={{ color }}>{s.totalRedirects}</p>
          <p className="text-xs text-gray-500">Sent to Google</p>
        </div>
        <div>
          <p className="text-2xl font-semibold tabular-nums" style={{ color }}>
            {s.scans ? `${Math.round((s.totalRedirects / s.scans) * 100)}%` : "–"}
          </p>
          <p className="text-xs text-gray-500">Conversion</p>
        </div>
      </div>

      <div className="mt-5 space-y-2">
        {STARS.map((r) => (
          <div key={r} className="grid grid-cols-[2.5rem_1fr_2.5rem] items-center gap-2 text-sm">
            <span className="tabular-nums text-gray-600">{r}★</span>
            <div className="h-3 overflow-hidden rounded-full bg-gray-100">
              <div className="h-full rounded-full" style={{ width: `${(s.redirects[r] / max) * 100}%`, background: accent }} />
            </div>
            <span className="text-right tabular-nums">{s.redirects[r]}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-gray-500">
        Average rating of customers sent to Google: {avg ? `${avg.toFixed(1)}★` : "–"}
      </p>
    </section>
  );
}

export default async function StatsPage({ params, searchParams }: { params: { slug: string }; searchParams: { key?: string } }) {
  if (!adminKeyOk(searchParams.key)) notFound();
  const b = getBusiness(params.slug);
  if (!b) notFound();

  let stats: MonthStats[] | null = null;
  let error = "";
  if (!redisConfigured()) error = "Counting is off: set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.";
  else {
    try {
      stats = await load(b.slug);
    } catch (e) {
      error = `Could not read counters (${e instanceof Error ? e.message : "error"}).`;
    }
  }

  return (
    <main className="mx-auto min-h-dvh max-w-3xl p-4 sm:p-6" style={{ background: `color-mix(in srgb, ${b.accentColor} 6%, #fff)` }}>
      <h1 className="text-xl font-semibold" style={{ color: b.brandColor }}>{b.name}</h1>
      <p className="text-sm text-gray-600">
        Review stand stats · {b.city} · months in India time
      </p>

      {error ? (
        <p className="mt-6 rounded-lg bg-amber-50 p-4 text-sm text-amber-900">{error}</p>
      ) : (
        stats && (
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <MonthCard s={stats[0]} title="This month" color={b.brandColor} accent={b.accentColor} />
            <MonthCard s={stats[1]} title="Last month" color={b.brandColor} accent={b.accentColor} />
          </div>
        )
      )}

      <p className="mt-6 text-xs text-gray-500">
        Scans = page opened (once per visit). Sent to Google = tapped “Copy &amp; open Google”, grouped by the stars
        they gave. Google decides whether the review is finally posted, so actual reviews may be fewer.
      </p>
    </main>
  );
}
