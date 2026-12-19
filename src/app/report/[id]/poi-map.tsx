// מפת סביבה סכמטית ("שרטוט") — הנכס במרכז, טבעות הליכה, גבולות תוכניות ונקודות עניין אמיתיות. SVG: חד בהדפסה, בלי אריחי מפה.
import type { PlanItem } from "@/lib/types";

type P = { kind: string; name: string; lat: number; lng: number; d: number };

// 3 קבוצות קטגוריאליות (תקינות לפיזור — palette slots 1–3) + צורה שונה לכל סוג; מפגעים בצבעי סטטוס עם אייקון
export const POI_GROUPS: { key: string; label: string; color: string; kinds: Record<string, { glyph: string; label: string; shape: "circle" | "square" | "diamond" }> }[] = [
  { key: "transit", label: "תחבורה", color: "#257de0", kinds: { bus: { glyph: "", label: "תחנת אוטובוס", shape: "circle" }, rail: { glyph: "R", label: "רכבת", shape: "square" }, lrt: { glyph: "L", label: "רכבת קלה", shape: "square" }, brt: { glyph: "B", label: "BRT", shape: "square" } } },
  { key: "edu", label: "חינוך", color: "#f47230", kinds: { school: { glyph: "ב", label: "בית ספר", shape: "square" }, kinder: { glyph: "", label: "גן / מעון", shape: "circle" } } },
  { key: "life", label: "שירותים וטבע", color: "#00a888", kinds: { park: { glyph: "♣", label: "גינה / פארק", shape: "circle" }, clinic: { glyph: "+", label: "מרפאה / בית מרקחת", shape: "square" }, shop: { glyph: "$", label: "סופרמרקט", shape: "diamond" } } },
  { key: "risk", label: "מפגעים ומיגון", color: "var(--bad)", kinds: { antenna: { glyph: "📶", label: "אנטנה סלולרית", shape: "diamond" }, fuel: { glyph: "⛽", label: "תחנת דלק", shape: "diamond" }, shelter: { glyph: "⛨", label: "מקלט", shape: "square" } } },
];
const META = Object.fromEntries(POI_GROUPS.flatMap((g) => Object.entries(g.kinds).map(([k, v]) => [k, { ...v, color: k === "shelter" ? "var(--navy, #0a2540)" : k === "fuel" ? "var(--warn)" : g.color, group: g.key }])));

export function PoiMap({ lat, lng, pois, plans, label, radius = 800 }: { lat: number; lng: number; pois: P[]; plans?: PlanItem[]; label: string; radius?: number }) {
  const W = 720, H = 560, cx = W / 2, cy = H / 2 + 6, S = (H / 2 - 34) / radius; // פיקסלים למטר
  const kx = 111_320 * Math.cos((lat * Math.PI) / 180), ky = 110_540;
  const xy = (la: number, ln: number) => [cx + (ln - lng) * kx * S, cy - (la - lat) * ky * S] as const;
  const inView = pois.filter((p) => META[p.kind] && p.d <= radius);
  // מפגעים ומקלטים מעל השאר
  const order = (k: string) => (["antenna", "fuel", "shelter"].includes(k) ? 2 : ["rail", "lrt", "brt", "school"].includes(k) ? 1 : 0);
  const sorted = [...inView].sort((a, b) => order(a.kind) - order(b.kind));
  const counts = Object.fromEntries(Object.keys(META).map((k) => [k, inView.filter((p) => p.kind === k).length]));
  const clipId = "mapclip";

  return (
    <figure className="poi-map" style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ direction: "ltr" }} role="img" aria-label={`מפת סביבה סביב ${label}: ${inView.length} נקודות עניין ברדיוס ${radius} מטר`}>
        <defs>
          <pattern id="grid100" width={100 * S} height={100 * S} patternUnits="userSpaceOnUse" x={cx} y={cy}>
            <path d={`M ${100 * S} 0 L 0 0 0 ${100 * S}`} fill="none" stroke="rgba(var(--line-rgb), .55)" strokeWidth="1" />
          </pattern>
          <clipPath id={clipId}><circle cx={cx} cy={cy} r={radius * S + 14} /></clipPath>
          <radialGradient id="glow"><stop offset="0" stopColor="rgba(var(--accent-rgb), .22)" /><stop offset="1" stopColor="rgba(var(--accent-rgb), 0)" /></radialGradient>
        </defs>
        <rect width={W} height={H} rx="18" fill="var(--panel-2)" />
        <g clipPath={`url(#${clipId})`}>
          <rect width={W} height={H} fill="url(#grid100)" />
          {(plans ?? []).filter((p) => p.polygon && p.polygon.length > 2 && p.distanceM <= radius).slice(0, 18).map((p) => (
            <polygon key={p.id + p.name} points={p.polygon!.map(([a, b]) => xy(a, b).join(",")).join(" ")}
              fill={p.kind === "urban-renewal" ? "rgba(var(--accent-rgb), .10)" : "rgba(var(--line-rgb), .18)"}
              stroke={p.kind === "urban-renewal" ? "var(--accent)" : "rgba(var(--text-rgb), .25)"} strokeWidth="1.2" strokeDasharray="5 4"><title>{`${p.name} · ${p.status}`}</title></polygon>
          ))}
        </g>
        <circle cx={cx} cy={cy} r={radius * S * 0.5} fill="url(#glow)" />
        {[200, 400, 800].filter((m) => m <= radius).map((m) => (
          <g key={m}>
            <circle cx={cx} cy={cy} r={m * S} fill="none" stroke="var(--accent)" strokeOpacity={m === 400 ? 0.75 : 0.4} strokeWidth={m === 400 ? 1.6 : 1} strokeDasharray={m === 400 ? undefined : "4 5"} />
            <rect x={cx - 38} y={cy - m * S - 10} width="76" height="18" rx="9" fill="var(--panel-solid, #fff)" stroke="rgba(var(--accent-rgb), .35)" />
            <text x={cx} y={cy - m * S + 3} textAnchor="middle" direction="rtl" fontSize="11" fontWeight="600" fill="var(--accent)">{`${m} מ' · ${Math.round(m / 80)} דק'`}</text>
          </g>
        ))}
        {sorted.map((p, i) => {
          const m = META[p.kind], [x, y] = xy(p.lat, p.lng), r = p.kind === "bus" || p.kind === "kinder" ? 5.5 : 9;
          const shape = m.shape === "circle" ? <circle cx={x} cy={y} r={r} />
            : m.shape === "square" ? <rect x={x - r} y={y - r} width={r * 2} height={r * 2} rx="3" />
            : <rect x={x - r * 0.85} y={y - r * 0.85} width={r * 1.7} height={r * 1.7} rx="2" transform={`rotate(45 ${x} ${y})`} />;
          return (
            <g key={i} fill={m.color} stroke="var(--panel-solid, #fff)" strokeWidth="2">
              {shape}
              {m.glyph && r > 6 && <text x={x} y={y + 3.6} textAnchor="middle" fontSize={m.glyph.length > 1 ? 9 : 10} fontWeight="800" fill="#fff" stroke="none">{m.glyph}</text>}
              <title>{`${m.label}${p.name ? ` · ${p.name}` : ""} · ${p.d} מ'`}</title>
            </g>
          );
        })}
        {/* הנכס */}
        <g transform={`translate(${cx} ${cy})`}>
          <circle r="22" fill="var(--accent)" opacity=".18" />
          <path d="M -12 2 L 0 -11 L 12 2 L 12 13 L -12 13 Z" fill="var(--text)" stroke="var(--panel-solid, #fff)" strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="-3.5" y="5" width="7" height="8" fill="var(--accent)" />
        </g>
        {/* צפון וקנה מידה */}
        <g transform={`translate(${W - 40} 44)`} fill="var(--text)">
          <circle r="17" fill="var(--panel-solid, #fff)" stroke="var(--line2)" />
          <path d="M 0 -12 L 6 6 L 0 2 L -6 6 Z" />
          <text y="30" textAnchor="middle" fontSize="11" fontWeight="700">N</text>
        </g>
        <g transform={`translate(24 ${H - 26})`}>
          <rect width={200 * S} height="6" fill="var(--text)" rx="2" />
          <rect width={100 * S} height="6" fill="var(--panel-solid, #fff)" stroke="var(--text)" rx="2" />
          <text x={200 * S + 10} y="7" fontSize="11" fill="var(--soft)" direction="rtl" textAnchor="end">200 מ'</text>
        </g>
        <text x={24} y={30} fontSize="12" fill="var(--muted)" direction="rtl" textAnchor="end">כל משבצת = 100×100 מ'</text>
      </svg>
      <figcaption className="map-legend">
        {POI_GROUPS.map((g) => {
          const items = Object.entries(g.kinds).filter(([k]) => counts[k]);
          if (!items.length) return null;
          return (
            <div key={g.key} className="lg-group">
              <b>{g.label}</b>
              {items.map(([k, v]) => (
                <span key={k} className="lg-item">
                  <svg width="16" height="16" viewBox="-8 -8 16 16" aria-hidden="true"><g fill={META[k].color}>{v.shape === "circle" ? <circle r="6" /> : v.shape === "square" ? <rect x="-6" y="-6" width="12" height="12" rx="2" /> : <rect x="-5" y="-5" width="10" height="10" transform="rotate(45)" />}</g></svg>
                  {v.label} <b>{counts[k]}</b>
                </span>
              ))}
            </div>
          );
        })}
        <div className="lg-group"><b>תכנון</b><span className="lg-item"><svg width="16" height="16" aria-hidden="true"><rect x="1" y="3" width="14" height="10" fill="rgba(11,127,120,.12)" stroke="var(--accent)" strokeDasharray="3 2" /></svg>תוכנית התחדשות</span><span className="lg-item"><svg width="16" height="16" aria-hidden="true"><rect x="1" y="3" width="14" height="10" fill="rgba(150,160,175,.2)" stroke="#888" strokeDasharray="3 2" /></svg>תוכנית אחרת</span></div>
      </figcaption>
    </figure>
  );
}
