import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { allSlugs, getBusiness } from "@/lib/business";
import { BRAND_NAME, BRAND_URL, googleReviewUrl } from "@/lib/config";
import { DICT } from "@/lib/i18n";
import ReviewFlow from "./ReviewFlow";

// Every business page is pre-rendered at build time → static HTML from the CDN.
export const dynamicParams = false;
export function generateStaticParams() {
  return allSlugs().map((slug) => ({ slug }));
}

type Props = { params: { slug: string } };

export function generateMetadata({ params }: Props): Metadata {
  const b = getBusiness(params.slug);
  return { title: b ? `${b.name} — Review` : "Review" };
}

export default function ReviewPage({ params }: Props) {
  const b = getBusiness(params.slug);
  if (!b) notFound();

  const theme = {
    "--brand": b.brandColor,
    "--accent": b.accentColor,
    "--surface": `color-mix(in srgb, ${b.accentColor} 6%, #ffffff)`,
  } as React.CSSProperties;
  const googleUrl = googleReviewUrl(b.placeId);

  if (!b.isActive) {
    return (
      <main style={theme} className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-surface p-6 text-center">
        <h1 className="text-xl font-semibold text-brand">{b.name}</h1>
        <a href={googleUrl} className="rounded-full bg-[#1a73e8] px-7 py-3.5 text-base font-medium text-white shadow-md">
          {DICT.leaveReview}
        </a>
      </main>
    );
  }

  return (
    <main style={theme} className="min-h-dvh bg-surface">
      <ReviewFlow
        biz={{
          slug: b.slug,
          name: b.name,
          personName: b.personName ?? null,
          logo: b.logo,
          googleUrl,
        }}
        brand={{ name: BRAND_NAME, url: BRAND_URL }}
      />
    </main>
  );
}
