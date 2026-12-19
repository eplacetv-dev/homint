"use client";
// גרפים למקורות הציבוריים הנוספים. כל גרף "מצטייר" פעם אחת כשהוא נכנס למסך (לא בהדפסה ולא עם הפחתת תנועה).
import { useEffect, useRef, useState } from "react";

import { CAT, LU_COLOR, OTHER } from "@/lib/viz-colors";

function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [inView, set] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return set(true);
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { set(true); io.disconnect(); } }, { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, inView] as const;
}

/** טבעת (דונאט) — עד 6 פרוסות + "אחר". צבע קבוע לפי ישות, מקרא עם ערכים. */
export function Pie({ slices, size = 200, center, unit = "", label }: {
  slices: { label: string; value: number; color?: string }[]; size?: number; center?: { value: string; label: string }; unit?: string; label: string;
}) {
  const [ref, inView] = useInView<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const sorted = [...slices].filter((s) => s.value > 0);
  const main = sorted.slice(0, 6);
  const rest = sorted.slice(6).reduce((a, s) => a + s.value, 0);
  const parts = [...main.map((s, i) => ({ ...s, color: s.color ?? CAT[i] })), ...(rest ? [{ label: "אחר", value: rest, color: OTHER }] : [])];
  const total = parts.reduce((a, s) => a + s.value, 0) || 1;
  const r = size / 2 - 16, C = 2 * Math.PI * r, gap = parts.length > 1 ? 2 : 0;
  let acc = 0;
  const h = hover != null ? parts[hover] : null;
  return (
    <div ref={ref} className={`pie ${inView ? "in" : ""}`}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label={`${label}: ${parts.map((p) => `${p.label} ${Math.round((p.value / total) * 100)}%`).join(", ")}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(var(--line-rgb), .45)" strokeWidth="22" />
        {parts.map((p, i) => {
          const len = (p.value / total) * C, off = acc;
          acc += len;
          return (
            <circle key={p.label} className="pie-seg" style={{ "--len": `${len}`, transitionDelay: `${i * 90}ms` } as React.CSSProperties}
              cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.color} strokeWidth={hover === i ? 28 : 22}
              strokeDasharray={`${Math.max(0.5, len - gap)} ${C}`} strokeDashoffset={-off} transform={`rotate(-90 ${size / 2} ${size / 2})`}
              onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />
          );
        })}
        <text x={size / 2} y={size / 2 + 4} textAnchor="middle" fontSize={h ? 26 : 28} fontWeight="900" fontFamily="Frank Ruhl Libre, serif" fill="var(--text)">
          {h ? `${Math.round((h.value / total) * 100)}%` : center?.value ?? ""}
        </text>
        <text x={size / 2} y={size / 2 + 24} textAnchor="middle" fontSize="11.5" fill="var(--muted)" direction="rtl">{h ? h.label : center?.label ?? ""}</text>
      </svg>
      <ul className="pie-legend">
        {parts.map((p, i) => (
          <li key={p.label} className={hover === i ? "on" : ""} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <i style={{ background: p.color }} />
            <span>{p.label}</span>
            <b>{Math.round((p.value / total) * 100)}%</b>
            {unit && <small>{p.value.toLocaleString("he-IL")}{unit}</small>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** מגמת מדד מחירי הדירות — מחוז מול כלל הארץ, מאונדקס ל-100 בתחילת התקופה. ציר אחד. */
export function IndexTrend({ series, national, region, months = 60 }: {
  series: { period: string; idx: number }[]; national: { period: string; idx: number }[]; region: string; months?: number;
}) {
  const [ref, inView] = useInView<HTMLDivElement>();
  const [hi, setHi] = useState<number | null>(null);
  const a = series.slice(-months), nmap = new Map(national.map((p) => [p.period, p.idx]));
  if (a.length < 6) return null;
  const base = a[0].idx, nbase = nmap.get(a[0].period) ?? national[0]?.idx ?? 1;
  const A = a.map((p) => ({ p: p.period, v: (p.idx / base) * 100 }));
  const same = region === "כלל הארץ";
  const N = same ? [] : a.map((p) => ({ p: p.period, v: nmap.has(p.period) ? (nmap.get(p.period)! / nbase) * 100 : NaN }));
  const vals = [...A, ...N].map((x) => x.v).filter(Number.isFinite);
  const lo = Math.floor(Math.min(...vals) / 5) * 5, hiV = Math.ceil(Math.max(...vals) / 5) * 5;
  const W = 640, H = 240, L = 40, Rm = 92, T = 14, B = 28;
  const x = (i: number) => L + (i / (A.length - 1)) * (W - L - Rm), y = (v: number) => T + (1 - (v - lo) / (hiV - lo || 1)) * (H - T - B);
  const path = (s: { v: number }[]) => s.map((p, i) => (Number.isFinite(p.v) ? `${i && Number.isFinite(s[i - 1].v) ? "L" : "M"}${x(i).toFixed(1)},${y(p.v).toFixed(1)}` : "")).join("");
  const ticks = [];
  for (let v = lo; v <= hiV; v += (hiV - lo) / 4) ticks.push(Math.round(v));
  const years = A.map((p, i) => ({ i, y: p.p.slice(0, 4), m: p.p.slice(5) })).filter((p) => p.m === "01");
  const last = A[A.length - 1], lastN = N[N.length - 1];
  const move = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setHi(Math.max(0, Math.min(A.length - 1, Math.round(((px - L) / (W - L - Rm)) * (A.length - 1)))));
  };
  const fmt = (p: string) => p.split("-").reverse().join("/");
  return (
    <div ref={ref} className={`trend ${inView ? "in" : ""}`}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ direction: "ltr", display: "block" }} onMouseMove={move} onMouseLeave={() => setHi(null)}
        role="img" aria-label={`מדד מחירי הדירות, ${region}: שינוי של ${(last.v - 100).toFixed(1)}% מ-${fmt(A[0].p)} עד ${fmt(last.p)}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - Rm} y1={y(t)} y2={y(t)} stroke="rgba(var(--line-rgb), .7)" strokeWidth="1" strokeDasharray={t === 100 ? "0" : "2 4"} />
            <text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{t}</text>
          </g>
        ))}
        {years.map((p) => <text key={p.y} x={x(p.i)} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--muted)">{p.y}</text>)}
        {!same && <path className="trend-line" d={path(N)} fill="none" stroke={CAT[1]} strokeWidth="2" pathLength={1} />}
        <path className="trend-line" d={path(A)} fill="none" stroke={CAT[0]} strokeWidth="2.5" pathLength={1} />
        <circle cx={x(A.length - 1)} cy={y(last.v)} r="4" fill={CAT[0]} stroke="#fff" strokeWidth="2" />
        <text x={x(A.length - 1) + 8} y={y(last.v) + 4} fontSize="12" fontWeight="700" fill="var(--text)" direction="rtl" textAnchor="end">{region}</text>
        {!same && lastN && Number.isFinite(lastN.v) && <>
          <circle cx={x(N.length - 1)} cy={y(lastN.v)} r="4" fill={CAT[1]} stroke="#fff" strokeWidth="2" />
          <text x={x(N.length - 1) + 8} y={y(lastN.v) + (Math.abs(y(lastN.v) - y(last.v)) < 16 ? (lastN.v < last.v ? 16 : -10) : 4)} fontSize="12" fill="var(--soft)" direction="rtl" textAnchor="end">כלל הארץ</text>
        </>}
        {hi != null && (
          <g pointerEvents="none">
            <line x1={x(hi)} x2={x(hi)} y1={T} y2={H - B} stroke="var(--navy)" strokeOpacity=".35" />
            <circle cx={x(hi)} cy={y(A[hi].v)} r="4.5" fill={CAT[0]} stroke="#fff" strokeWidth="2" />
            {!same && Number.isFinite(N[hi]?.v) && <circle cx={x(hi)} cy={y(N[hi].v)} r="4.5" fill={CAT[1]} stroke="#fff" strokeWidth="2" />}
          </g>
        )}
      </svg>
      <div className="trend-tip" aria-live="polite">
        {hi != null ? (
          <><b>{fmt(A[hi].p)}</b><span><i style={{ background: CAT[0] }} />{region}: {(A[hi].v - 100 >= 0 ? "+" : "")}{(A[hi].v - 100).toFixed(1)}%</span>
            {!same && Number.isFinite(N[hi]?.v) && <span><i style={{ background: CAT[1] }} />כלל הארץ: {(N[hi].v - 100 >= 0 ? "+" : "")}{(N[hi].v - 100).toFixed(1)}%</span>}</>
        ) : (
          <><span><i style={{ background: CAT[0] }} />{region}</span>{!same && <span><i style={{ background: CAT[1] }} />כלל הארץ</span>}<span className="muted">מאונדקס ל-100 ב-{fmt(A[0].p)} · העבירו עכבר על הגרף</span></>
        )}
      </div>
    </div>
  );
}

/** עמודות לאורך זמן — סדרה אחת */
export function YearBars({ rows, unit = "" }: { rows: { label: string; value: number }[]; unit?: string }) {
  const [ref, inView] = useInView<HTMLDivElement>();
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div ref={ref} className={`ybars ${inView ? "in" : ""}`} role="img" aria-label={rows.map((r) => `${r.label}: ${r.value.toLocaleString("he-IL")}${unit}`).join(", ")}>
      {rows.map((r, i) => (
        <div key={r.label} className="ybar">
          <small>{r.value.toLocaleString("he-IL")}</small>
          <i style={{ height: `${(r.value / max) * 100}%`, transitionDelay: `${i * 70}ms`, background: i === rows.length - 1 ? CAT[0] : "rgba(37,125,224,.38)" }} />
          <span>{r.label}</span>
        </div>
      ))}
    </div>
  );
}

/** מזהמי אוויר מול הנחיות WHO — פס לכל מזהם, קו הסף מסומן */
export function AirBars({ rows }: { rows: { label: string; value: number; limit: number }[] }) {
  const [ref, inView] = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className={`airbars ${inView ? "in" : ""}`}>
      {rows.map((r, i) => {
        const max = Math.max(r.limit * 1.6, r.value * 1.1), over = r.value > r.limit;
        return (
          <div key={r.label} className="air-row">
            <span className="air-l">{r.label}</span>
            <div className="air-track" role="img" aria-label={`${r.label}: ${r.value} מיקרוגרם למ"ק, סף WHO ${r.limit}${over ? " — מעל הסף" : ""}`}>
              <i className="air-fill" style={{ width: `${(r.value / max) * 100}%`, transitionDelay: `${i * 80}ms`, background: over ? "var(--warn)" : CAT[2] }} />
              <b className="air-lim" style={{ insetInlineStart: `${(r.limit / max) * 100}%` }}><small>WHO {r.limit}</small></b>
            </div>
            <span className="air-v">{over && <span aria-hidden="true" style={{ color: "var(--warn)" }}>! </span>}{r.value}</span>
          </div>
        );
      })}
      <p className="muted" style={{ fontSize: 12.5 }}>µg/m³, ממוצע 30 הימים האחרונים. הקו האנכי — הנחיית ארגון הבריאות העולמי (2021).</p>
    </div>
  );
}

/** מפת ייעודי קרקע מדגימת רשת — ריבוע לכל נקודת דגימה */
export function LandUseMap({ cells, lat, lng, radius }: { cells: { lat: number; lng: number; group: string }[]; lat: number; lng: number; radius: number }) {
  const [ref, inView] = useInView<HTMLDivElement>();
  const S = 220, c = S / 2, px = (c - 8) / radius, k = 111_320, kx = k * Math.cos((lat * Math.PI) / 180), cell = (radius / 10) * px;
  return (
    <div ref={ref} className={`lumap ${inView ? "in" : ""}`}>
      <svg viewBox={`0 0 ${S} ${S}`} width={S} height={S} style={{ direction: "ltr" }} role="img" aria-label={`מפת ייעודי קרקע ברדיוס ${radius} מ' סביב הנכס`}>
        <circle cx={c} cy={c} r={c - 6} fill="#f7fafc" stroke="rgba(var(--line-rgb), .9)" />
        {cells.map((p, i) => {
          const x = c + (p.lng - lng) * kx * px, y = c - (p.lat - lat) * k * px;
          return <rect key={i} className="lu-cell" style={{ transitionDelay: `${Math.round(Math.hypot(x - c, y - c) * 4)}ms` }} x={x - cell / 2 + 0.6} y={y - cell / 2 + 0.6} width={cell - 1.2} height={cell - 1.2} rx="1.5" fill={LU_COLOR[p.group] ?? OTHER} />;
        })}
        <g transform={`translate(${c} ${c})`}><circle r="9" fill="#fff" /><path d="M0 -6 L5.5 -1.5 V5 H-5.5 V-1.5 Z" fill="var(--navy)" /></g>
      </svg>
    </div>
  );
}
