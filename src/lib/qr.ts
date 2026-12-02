import QRCode from "qrcode";

type Opts = { logoHref?: string | null; dark?: string; light?: string; margin?: number };

/**
 * Vector QR (error correction H) with an optional centred logo.
 * The logo box covers ~24% of the width (~6% of the area) — well inside H's 30% recovery budget.
 */
export async function qrSvg(url: string, { logoHref, dark = "#111111", light = "#ffffff", margin = 0 }: Opts = {}) {
  let svg = await QRCode.toString(url, { type: "svg", errorCorrectionLevel: "H", margin, color: { dark, light } });
  const n = Number(svg.match(/viewBox="0 0 (\d+) \d+"/)?.[1] ?? 0);
  svg = svg.replace("<svg ", '<svg width="100%" height="100%" ');
  if (!logoHref || !n) return svg;
  const box = n * 0.24;
  const pos = (n - box) / 2;
  const pad = n * 0.015;
  const overlay =
    `<rect x="${pos - pad}" y="${pos - pad}" width="${box + pad * 2}" height="${box + pad * 2}" rx="${n * 0.03}" fill="${light}"/>` +
    `<image href="${logoHref.replace(/"/g, "&quot;")}" x="${pos}" y="${pos}" width="${box}" height="${box}" preserveAspectRatio="xMidYMid meet"/>`;
  return svg.replace("</svg>", `${overlay}</svg>`);
}
