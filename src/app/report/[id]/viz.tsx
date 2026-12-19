// גרפים לתדריך — SVG טהור (מתרנדר בשרת, חד בהדפסה וב-PDF). צבע לפי תפקיד: סטטוס = מצב, accent = סדרה יחידה.
import { nis } from "@/lib/finance";

const STATUS = { good: "var(--good)", warn: "var(--warn)", bad: "var(--bad)" };
export const toneOf = (score: number) => (score >= 70 ? STATUS.good : score >= 50 ? STATUS.warn : STATUS.bad);

/** מכ"ם ציונים — סדרה אחת, 0–100. שכבה שלא נבדקה מסומנת "—" ולא נכנסת לצורה */
export function Radar({ items, size = 320 }: { items: { label: string; value: number | null }[]; size?: number }) {
  const n = items.length, c = size / 2, R = size / 2 - 58;
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [c + Math.cos(a) * R * (v / 100), c + Math.sin(a) * R * (v / 100)] as const;
  };
  const poly = items.map((it, i) => pt(i, it.value ?? 0).join(",")).join(" ");
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width="100%" style={{ maxWidth: size, display: "block", margin: "0 auto", direction: "ltr" }} role="img"
      aria-label={`ציון לפי שכבה: ${items.map((i) => `${i.label} ${i.value ?? "לא נבדק"}`).join(", ")}`}>
      {[25, 50, 75, 100].map((g) => (
        <polygon key={g} points={items.map((_, i) => pt(i, g).join(",")).join(" ")} fill={g === 100 ? "rgba(var(--accent-rgb), .03)" : "none"} stroke="rgba(var(--line-rgb), .9)" strokeWidth="1" />
      ))}
      {items.map((_, i) => { const [x, y] = pt(i, 100); return <line key={i} x1={c} y1={c} x2={x} y2={y} stroke="rgba(var(--line-rgb), .7)" strokeWidth="1" />; })}
      <polygon points={poly} fill="rgba(var(--accent-rgb), .16)" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
      {items.map((it, i) => {
        if (it.value == null) return null;
        const [x, y] = pt(i, it.value);
        return <circle key={i} cx={x} cy={y} r="4.5" fill="var(--accent)" stroke="var(--panel-solid, #fff)" strokeWidth="2"><title>{`${it.label}: ${it.value}`}</title></circle>;
      })}
      {items.map((it, i) => {
        const [x, y] = pt(i, 128);
        const anchor = Math.abs(x - c) < 8 ? "middle" : x > c ? "start" : "end";
        return (
          <g key={it.label}>
            <text x={x} y={y - 4} textAnchor={anchor} fontSize="12" fill="var(--soft)" fontWeight="500">{it.label}</text>
            <text x={x} y={y + 13} textAnchor={anchor} fontSize="15" fontWeight="800" fill="var(--text)" fontFamily="Frank Ruhl Libre, serif">{it.value ?? "—"}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** טבעת סטטוס: בעיות / לתשומת לב / תקין — עם תוויות (לא צבע בלבד) */
export function StatusDonut({ issues, attention, ok, size = 150 }: { issues: number; attention: number; ok: number; size?: number }) {
  const parts = [{ v: issues, c: STATUS.bad, l: "בעיות", i: "✕" }, { v: attention, c: STATUS.warn, l: "לתשומת לב", i: "!" }, { v: ok, c: STATUS.good, l: "תקין", i: "✓" }];
  const total = Math.max(1, issues + attention + ok), r = size / 2 - 12, C = 2 * Math.PI * r, gap = 3;
  let acc = 0;
  return (
    <div className="row" style={{ "--gap": "16px", alignItems: "center" } as React.CSSProperties}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img" aria-label={`${issues} בעיות, ${attention} לתשומת לב, ${ok} תקין`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(var(--line-rgb), .5)" strokeWidth="14" />
        {parts.filter((p) => p.v > 0).map((p) => {
          const len = (p.v / total) * C, off = acc; acc += len;
          return <circle key={p.l} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.c} strokeWidth="14" strokeDasharray={`${Math.max(0, len - gap)} ${C}`}
            strokeDashoffset={-off} transform={`rotate(-90 ${size / 2} ${size / 2})`} strokeLinecap="butt" />;
        })}
        <text x={size / 2} y={size / 2 + 2} textAnchor="middle" fontSize="30" fontWeight="800" fontFamily="Frank Ruhl Libre, serif" fill="var(--text)">{issues + attention + ok}</text>
        <text x={size / 2} y={size / 2 + 22} textAnchor="middle" fontSize="11" fill="var(--muted)">בדיקות</text>
      </svg>
      <div className="stack" style={{ "--gap": "8px" } as React.CSSProperties}>
        {parts.map((p) => (
          <div key={p.l} className="row" style={{ "--gap": "8px", fontSize: 14 } as React.CSSProperties}>
            <span className="sicon" style={{ color: p.c, width: 20, height: 20, fontSize: 11 }}>{p.i}</span>
            <b style={{ fontFamily: "var(--display)", fontSize: 18, minWidth: 22 }}>{p.v}</b><span className="soft">{p.l}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** מד חצי-עיגול (0–max) */
export function Gauge({ value, max = 100, label, unit = "", color, sub }: { value: number; max?: number; label: string; unit?: string; color?: string; sub?: string }) {
  const W = 180, H = 108, r = 72, cx = W / 2, cy = 92, f = Math.max(0, Math.min(1, value / max));
  const arc = (t: number) => [cx - Math.cos(Math.PI * t) * r, cy - Math.sin(Math.PI * t) * r] as const;
  const [ex, ey] = arc(f);
  const col = color ?? toneOf((value / max) * 100);
  return (
    <figure className="gauge" style={{ margin: 0, textAlign: "center" }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: W }} role="img" aria-label={`${label}: ${value}${unit}`}>
        <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke="rgba(var(--line-rgb), .6)" strokeWidth="12" strokeLinecap="round" />
        {f > 0 && <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${ex} ${ey}`} fill="none" stroke={col} strokeWidth="12" strokeLinecap="round" />}
        <text x={cx} y={cy - 12} textAnchor="middle" fontSize="28" fontWeight="800" fontFamily="Frank Ruhl Libre, serif" fill="var(--text)">{value}{unit}</text>
      </svg>
      <figcaption style={{ fontSize: 13, fontWeight: 600 }}>{label}{sub && <span className="muted" style={{ display: "block", fontWeight: 400, fontSize: 12 }}>{sub}</span>}</figcaption>
    </figure>
  );
}

/** רשימת עמודות אופקיות עם תווית וערך מימין לפס */
export function HBars({ rows, color = "var(--accent)" }: { rows: { label: string; value: number; display?: string; color?: string; note?: string }[]; color?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="hbars" role="list">
      {rows.map((r) => (
        <div key={r.label} className="hbar" role="listitem" title={r.note}>
          <span className="hbar-l">{r.label}</span>
          <span className="hbar-t"><i style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, background: r.color ?? color }} /></span>
          <b className="hbar-v">{r.display ?? r.value.toLocaleString("he-IL")}</b>
        </div>
      ))}
    </div>
  );
}

/** מרחק הליכה: lollipop לכל שירות, עם קווי 5/10/15 דקות הליכה (HTML — טקסט עברי תקין) */
export function Proximity({ rows, max = 1200 }: { rows: { label: string; d: number; glyph: string; color: string }[]; max?: number }) {
  const pos = (d: number) => `${(Math.min(d, max) / max) * 100}%`;
  const fmt = (d: number) => (d > max ? `מעל ${(max / 1000).toFixed(1)} ק"מ` : d >= 1000 ? `${(d / 1000).toFixed(1)} ק"מ` : `${Math.round(d)} מ'`);
  return (
    <div className="prox" role="list">
      <div className="prox-row prox-axis" aria-hidden="true">
        <span />
        <span className="prox-track">{[0, 400, 800, 1200].filter((m) => m <= max).map((m) => <em key={m} style={{ insetInlineStart: pos(m) }}>{m ? `${m / 80} דק'` : "הבית"}</em>)}</span>
      </div>
      {rows.map((r) => (
        <div key={r.label} className="prox-row" role="listitem" aria-label={`${r.label}: ${fmt(r.d)}`}>
          <span className="prox-l">{r.label}</span>
          <span className="prox-track">
            {[400, 800, 1200].filter((m) => m <= max).map((m) => <s key={m} style={{ insetInlineStart: pos(m) }} />)}
            <i className="prox-stem" style={{ width: pos(r.d), background: r.color }} />
            <b className="prox-dot" style={{ insetInlineStart: pos(r.d), background: r.color }}>{r.glyph}</b>
            <small className="prox-v" style={{ insetInlineStart: `calc(${pos(r.d)} + 18px)` }}>{fmt(r.d)}</small>
          </span>
        </div>
      ))}
    </div>
  );
}

/** עלות כוללת: מחיר מול עלויות נלוות (2 מקטעים) + פירוט הנלוות */
export function CostSplit({ price, lines }: { price: number; lines: { label: string; amount: number }[] }) {
  const closing = lines.reduce((s, l) => s + l.amount, 0), total = price + closing;
  return (
    <div className="stack" style={{ "--gap": "12px" } as React.CSSProperties}>
      <div className="split-bar" role="img" aria-label={`מחיר ${nis(price)}, עלויות נלוות ${nis(closing)}`}>
        <i style={{ flex: price, background: "var(--accent)" }} />
        <i style={{ flex: Math.max(closing, total * 0.04), background: "var(--warn)" }} />
      </div>
      <div className="row" style={{ "--gap": "18px", fontSize: 14 } as React.CSSProperties}>
        <span><span className="key" style={{ background: "var(--accent)" }} />מחיר הדירה <b>{nis(price)}</b></span>
        <span><span className="key" style={{ background: "var(--warn)" }} />עלויות נלוות <b>{nis(closing)}</b> ({((closing / price) * 100).toFixed(1)}%)</span>
      </div>
      <HBars color="var(--warn)" rows={lines.filter((l) => l.amount > 0).sort((a, b) => b.amount - a.amount).map((l) => ({ label: l.label, value: l.amount, display: nis(l.amount) }))} />
    </div>
  );
}

/** עובדה בולטת (לא מד): ערך גדול + תווית, עם סימן סטטוס */
export function FactTile({ value, label, sub, color = "var(--accent)", icon }: { value: string; label: string; sub?: string; color?: string; icon?: string }) {
  return (
    <div className="gauge fact" style={{ "--c": color } as React.CSSProperties}>
      {icon && <span className="sicon" style={{ color, width: 26, height: 26, fontSize: 13 }}>{icon}</span>}
      <b>{value}</b>
      <span style={{ fontSize: 13, fontWeight: 600 }}>{label}</span>
      {sub && <span className="muted" style={{ fontSize: 12 }}>{sub}</span>}
    </div>
  );
}
