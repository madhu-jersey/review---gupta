import type { Lang } from "@/lib/types";

export type CardSize = "a6" | "card";
export const TRIM: Record<CardSize, { w: number; h: number }> = { a6: { w: 105, h: 148 }, card: { w: 85, h: 55 } };
export const BLEED = 3; // mm
export const MARK = 6; // mm zone outside the bleed for crop marks

const G_BLUE = "#4285F4";
const G_RED = "#EA4335";
const G_YELLOW = "#FBBC05";
const G_GREEN = "#34A853";

const LOCAL_LINE: Record<Lang, string | null> = {
  te: "మీ అనుభవాన్ని Google లో పంచుకోండి",
  hi: "Google पर अपना अनुभव साझा करें",
  en: null,
};

function GoogleG({ size }: { size: string }) {
  return (
    <svg viewBox="0 0 48 48" style={{ width: size, height: size, flex: "none" }} aria-hidden>
      <path fill={G_YELLOW} d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill={G_RED} d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill={G_GREEN} d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill={G_BLUE} d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function Stars({ size, color }: { size: string; color: string }) {
  return (
    <div style={{ display: "flex", gap: "0.8mm", justifyContent: "center" }} aria-label="5 stars">
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} viewBox="0 0 24 24" style={{ width: size, height: size }}>
          <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill={color} />
        </svg>
      ))}
    </div>
  );
}

function ScanTap({ size, color }: { size: string; color: string }) {
  const label: React.CSSProperties = { fontSize: "6.5pt", fontWeight: 600, letterSpacing: "0.12em", color };
  const icon: React.CSSProperties = { width: size, height: size };
  return (
    <div style={{ display: "flex", gap: "8mm", justifyContent: "center", alignItems: "center" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "1.5mm" }}>
        <svg viewBox="0 0 24 24" style={icon} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round">
          <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
          <path d="M8 8h3v3H8zM13 13h3v3h-3zM13 8h3M8 13v3" />
        </svg>
        <span style={label}>SCAN</span>
      </div>
      <div style={{ width: "0.3mm", height: size, background: "#d4d4d8" }} />
      <div style={{ display: "flex", alignItems: "center", gap: "1.5mm" }}>
        <svg viewBox="0 0 24 24" style={icon} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round">
          <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
          <path d="M10 6.5c1.6 1.4 1.6 3.6 0 5M12.5 5c2.6 2.3 2.6 6.2 0 8.5" />
          <path d="M11 18.5h2" />
        </svg>
        <span style={label}>TAP</span>
      </div>
    </div>
  );
}

function QrFrame({ svg, size, radius }: { svg: string; size: string; radius: string }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        padding: "1.6mm",
        borderRadius: radius,
        background: `conic-gradient(from 45deg, ${G_BLUE} 0 25%, ${G_RED} 0 50%, ${G_YELLOW} 0 75%, ${G_GREEN} 0 100%)`,
        boxSizing: "border-box",
        flex: "none",
      }}
    >
      <div
        style={{ width: "100%", height: "100%", background: "#fff", borderRadius: `calc(${radius} - 1.6mm)`, padding: "2.4mm", boxSizing: "border-box" }}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    </div>
  );
}

function Strip({ height }: { height: string }) {
  return (
    <div style={{ display: "flex", height, flex: "none" }}>
      {[G_BLUE, G_RED, G_YELLOW, G_GREEN].map((c) => (
        <div key={c} style={{ flex: 1, background: c }} />
      ))}
    </div>
  );
}

type Props = {
  size: CardSize;
  bleed: boolean;
  qrSvg: string;
  name: string;
  logoUrl: string | null;
  brandColor: string;
  accentColor: string;
  lang: Lang;
  poweredBy: string;
};

/** Renders one print page. All sizes in mm/pt so it prints 1:1 and stays vector. */
export function StandCard(p: Props) {
  const t = TRIM[p.size];
  const b = p.bleed ? BLEED : 0;
  const m = p.bleed ? MARK : 0;
  const pageW = t.w + 2 * (b + m);
  const pageH = t.h + 2 * (b + m);
  const local = LOCAL_LINE[p.lang];
  const paper = `color-mix(in srgb, ${p.accentColor} 5%, #ffffff)`;

  const art: React.CSSProperties = {
    position: "absolute",
    left: `${m}mm`,
    top: `${m}mm`,
    width: `${t.w + 2 * b}mm`,
    height: `${t.h + 2 * b}mm`,
    background: paper,
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
  };

  const Logo = ({ s }: { s: string }) =>
    p.logoUrl ? (
      <img src={p.logoUrl} alt="" style={{ width: s, height: s, borderRadius: "50%", objectFit: "cover", border: `0.4mm solid ${p.accentColor}`, flex: "none" }} />
    ) : null;

  return (
    <>
      <style>{`@page { size: ${pageW}mm ${pageH}mm; margin: 0 } html, body { margin: 0; padding: 0; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }`}</style>
      <div style={{ position: "relative", width: `${pageW}mm`, height: `${pageH}mm`, overflow: "hidden" }}>
        <div style={art}>
          {p.size === "a6" ? (
            <>
              <Strip height={`${b + 5}mm`} />
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: `5mm ${b + 7}mm ${b + 4}mm`,
                  textAlign: "center",
                }}
              >
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "1.6mm" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "2mm" }}>
                    <GoogleG size="9mm" />
                    <div style={{ fontSize: "13.5pt", fontWeight: 600, lineHeight: 1.15, color: "#202124", textAlign: "left" }}>
                      Share your experience
                      <br />
                      on Google
                    </div>
                  </div>
                  {local && <div style={{ fontSize: "9.5pt", fontWeight: 600, color: "#3c4043" }}>{local}</div>}
                  <Stars size="6mm" color={p.accentColor} />
                </div>

                <QrFrame svg={p.qrSvg} size="56mm" radius="6mm" />

                <ScanTap size="6mm" color="#3c4043" />

                <div style={{ display: "flex", alignItems: "center", gap: "2.5mm", justifyContent: "center" }}>
                  <Logo s="11mm" />
                  <div style={{ fontSize: "15pt", fontWeight: 600, color: p.brandColor, lineHeight: 1.1 }}>{p.name}</div>
                </div>

                <div style={{ fontSize: "6pt", color: "#80868b" }}>Powered by {p.poweredBy}</div>
              </div>
            </>
          ) : (
            <>
              <Strip height={`${b + 2.5}mm`} />
              <div style={{ flex: 1, display: "flex", alignItems: "center", gap: "4mm", padding: `2.5mm ${b + 4}mm ${b + 3}mm` }}>
                <QrFrame svg={p.qrSvg} size="38mm" radius="4.5mm" />
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "1.6mm", minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "1.5mm" }}>
                    <GoogleG size="5.5mm" />
                    <div style={{ fontSize: "8.5pt", fontWeight: 600, lineHeight: 1.15, color: "#202124" }}>Review us on Google</div>
                  </div>
                  {local && <div style={{ fontSize: "6.5pt", fontWeight: 600, color: "#3c4043", lineHeight: 1.3 }}>{local}</div>}
                  <div style={{ display: "flex" }}>
                    <Stars size="3.6mm" color={p.accentColor} />
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "1.5mm", marginTop: "1mm" }}>
                    <Logo s="6mm" />
                    <div style={{ fontSize: "9pt", fontWeight: 600, color: p.brandColor, lineHeight: 1.1 }}>{p.name}</div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "flex-start", transform: "scale(0.8)", transformOrigin: "left center" }}>
                    <ScanTap size="4mm" color="#3c4043" />
                  </div>
                  <div style={{ fontSize: "5pt", color: "#80868b" }}>Powered by {p.poweredBy}</div>
                </div>
              </div>
            </>
          )}
        </div>

        {p.bleed && (
          <svg
            viewBox={`0 0 ${pageW} ${pageH}`}
            style={{ position: "absolute", inset: 0, width: `${pageW}mm`, height: `${pageH}mm`, pointerEvents: "none" }}
            aria-hidden
          >
            {/* crop marks sit in the outer zone, aligned with the trim edges */}
            {(() => {
              const x1 = m + b;
              const x2 = m + b + t.w;
              const y1 = m + b;
              const y2 = m + b + t.h;
              const len = m - 1;
              const lines: [number, number, number, number][] = [
                [0, y1, len, y1], [x1, 0, x1, len],
                [pageW - len, y1, pageW, y1], [x2, 0, x2, len],
                [0, y2, len, y2], [x1, pageH - len, x1, pageH],
                [pageW - len, y2, pageW, y2], [x2, pageH - len, x2, pageH],
              ];
              return lines.map(([a, bb, c, d], i) => <line key={i} x1={a} y1={bb} x2={c} y2={d} stroke="#000" strokeWidth={0.1} />);
            })()}
          </svg>
        )}
      </div>
    </>
  );
}
