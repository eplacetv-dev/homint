"use client";
// מגמת מחיר למ"ר — סדרה אחת, קו 2px עם שטח עדין, crosshair ו-tooltip בריחוף. אין מקרא (סדרה אחת).
import { useState } from "react";

export function TrendChart({ data, label }: { data: { year: number; ppsqm: number }[]; label: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 560, H = 200, P = { t: 18, r: 16, b: 28, l: 56 };
  const ys = data.map((d) => d.ppsqm);
  const min = Math.min(...ys) * 0.95, max = Math.max(...ys) * 1.03;
  const x = (i: number) => P.l + (i / (data.length - 1)) * (W - P.l - P.r);
  const y = (v: number) => P.t + (1 - (v - min) / (max - min)) * (H - P.t - P.b);
  const path = data.map((d, i) => `${i ? "L" : "M"}${x(i)},${y(d.ppsqm)}`).join(" ");
  const ticks = [min, (min + max) / 2, max];
  const h = hover != null ? data[hover] : null;

  return (
    <figure style={{ margin: 0, position: "relative" }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${label}: מ-${ys[0].toLocaleString("he-IL")} ב-${data[0].year} ל-${ys[ys.length - 1].toLocaleString("he-IL")} ב-${data[data.length - 1].year}`}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const box = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((e.clientX - box.left) / box.width) * W;
          const i = Math.round(((px - P.l) / (W - P.l - P.r)) * (data.length - 1));
          setHover(Math.max(0, Math.min(data.length - 1, i)));
        }}>
        <defs>
          <linearGradient id="tg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#0b7f78" stopOpacity=".22" /><stop offset="1" stopColor="#0b7f78" stopOpacity="0" /></linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} stroke="rgba(var(--line-rgb), .12)" />
            <text x={P.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)" style={{ direction: "ltr" }}>{Math.round(t / 1000)}K</text>
          </g>
        ))}
        <path d={`${path} L${x(data.length - 1)},${H - P.b} L${x(0)},${H - P.b} Z`} fill="url(#tg)" />
        <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
        {data.map((d, i) => (
          <text key={d.year} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--muted)">{d.year}</text>
        ))}
        <circle cx={x(data.length - 1)} cy={y(ys[ys.length - 1])} r="4.5" fill="var(--accent)" stroke="var(--bg)" strokeWidth="2" />
        {h && hover != null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={H - P.b} stroke="rgba(var(--text-rgb), .35)" strokeDasharray="3 4" />
            <circle cx={x(hover)} cy={y(h.ppsqm)} r="5" fill="var(--accent)" stroke="var(--bg)" strokeWidth="2" />
          </g>
        )}
      </svg>
      {h && hover != null && (
        <div className="panel tight" style={{ position: "absolute", top: 0, left: `${(x(hover) / W) * 100}%`, transform: "translateX(-50%)", padding: "6px 10px", fontSize: 13, pointerEvents: "none", whiteSpace: "nowrap" }}>
          <b>{h.year}</b> · {h.ppsqm.toLocaleString("he-IL")} ₪ למ&quot;ר
          {hover > 0 && <span className="muted"> · {(((h.ppsqm - data[hover - 1].ppsqm) / data[hover - 1].ppsqm) * 100).toFixed(1)}%</span>}
        </div>
      )}
      <figcaption className="sr-only">
        <table><tbody>{data.map((d) => <tr key={d.year}><th>{d.year}</th><td>{d.ppsqm}</td></tr>)}</tbody></table>
      </figcaption>
    </figure>
  );
}
