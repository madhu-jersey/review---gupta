import { notFound } from "next/navigation";
import { adminKeyOk } from "@/lib/adminKey";
import { getBusiness } from "@/lib/business";
import { absoluteUrl, BRAND_NAME, reviewPageUrl } from "@/lib/config";
import { qrSvg } from "@/lib/qr";
import { StandCard, type CardSize } from "@/components/print/StandCard";

// Print tools: A6 stand + counter card. Only reachable with ?key=<PRINT_KEY>.
export const dynamic = "force-dynamic";

type Search = { key?: string; size?: string; bleed?: string; autoprint?: string };

export default async function PrintPage({ params, searchParams }: { params: { slug: string }; searchParams: Search }) {
  if (!adminKeyOk(searchParams.key)) notFound();
  const b = getBusiness(params.slug);
  if (!b) notFound();

  const size: CardSize = searchParams.size === "card" ? "card" : "a6";
  const bleed = searchParams.bleed === "1";
  const logo = b.logo ? absoluteUrl(b.logo) : null;
  const pageUrl = reviewPageUrl(b.slug);
  const svg = await qrSvg(pageUrl, { logoHref: logo, dark: "#111111" });
  const qrFile = await qrSvg(pageUrl, { logoHref: logo, margin: 4 });

  const link = (o: Partial<Search>) => {
    const q = new URLSearchParams({ key: searchParams.key!, size, bleed: bleed ? "1" : "0" });
    Object.entries(o).forEach(([k, v]) => v !== undefined && q.set(k, v));
    return `?${q}`;
  };
  const tab = (active: boolean) =>
    `rounded-md px-3 py-1.5 ${active ? "bg-gray-900 text-white" : "border border-gray-300 bg-white text-gray-800"}`;

  return (
    <>
      {/* Screen-only toolbar — hidden when printing */}
      <style>{`@media print { .no-print { display: none !important } }`}</style>
      <div className="no-print flex flex-wrap items-center gap-2 border-b border-gray-200 bg-gray-50 p-3 font-sans text-sm">
        <strong className="mr-2">{b.name}</strong>
        <a href={link({ size: "a6" })} className={tab(size === "a6")}>A6 stand</a>
        <a href={link({ size: "card" })} className={tab(size === "card")}>Counter card 85×55</a>
        <a href={link({ bleed: bleed ? "0" : "1" })} className={tab(bleed)}>
          {bleed ? "✓ " : ""}3 mm bleed + crop marks
        </a>
        <a href={link({ autoprint: "1" })} className="rounded-md bg-[#1a73e8] px-3 py-1.5 font-medium text-white">
          Print / Save as PDF
        </a>
        <a
          href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrFile.replace('width="100%" height="100%" ', 'width="2000" height="2000" '))}`}
          download={`${b.slug}-qr.svg`}
          className={tab(false)}
        >
          QR (SVG)
        </a>
        <a href={`/stats/${b.slug}?key=${encodeURIComponent(searchParams.key!)}`} className={tab(false)}>
          Stats
        </a>
        <span className="ml-auto text-xs text-gray-500">
          NFC URL: <code className="select-all">{pageUrl}</code>
        </span>
      </div>

      <StandCard
        size={size}
        bleed={bleed}
        qrSvg={svg}
        name={b.name}
        logoUrl={logo}
        brandColor={b.brandColor}
        accentColor={b.accentColor}
        lang={b.defaultLang}
        poweredBy={BRAND_NAME}
      />
      {searchParams.autoprint === "1" && (
        <script
          dangerouslySetInnerHTML={{
            __html: "window.addEventListener('load',function(){(document.fonts?document.fonts.ready:Promise.resolve()).then(function(){setTimeout(print,300)})})",
          }}
        />
      )}
    </>
  );
}
