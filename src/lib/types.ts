export const LANGS = ["te", "en", "hi"] as const;
export type Lang = (typeof LANGS)[number];

export type Service = { id: string; en: string; te: string; hi: string };

export type Business = {
  /** URL part: /r/<slug>. Lowercase letters, numbers, dashes. Never change it after QR codes are printed. */
  slug: string;
  name: string;
  /** Path under /public (e.g. "/logos/gupta.png") or a full URL. null = first letter of the name. */
  logo: string | null;
  city: string;
  category: string;
  personName?: string;
  /** Google Place ID (starts with ChIJ…). */
  placeId: string;
  services: Service[];
  brandColor: string;
  accentColor: string;
  /** Printed stand only: adds a Telugu/Hindi line under "Share your experience on Google". The review page is English-only. */
  defaultLang: Lang;
  /** false = page shows only a plain "Review us on Google" button. */
  isActive: boolean;
};
