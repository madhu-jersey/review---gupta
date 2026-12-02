export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
export const BRAND_NAME = process.env.MY_BRAND_NAME || "ReviewQR";
export const BRAND_URL = process.env.MY_BRAND_URL || SITE_URL;

export const reviewPageUrl = (slug: string) => `${SITE_URL}/r/${slug}`;
export const googleReviewUrl = (placeId: string) =>
  `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}`;

/** Logos in /public are relative; make them absolute for the print page / QR. */
export const absoluteUrl = (path: string) => (/^https?:\/\//.test(path) ? path : `${SITE_URL}${path}`);
