"use client";
// הסריקה החיה: מפה סכמטית שמתמלאת בנקודות אמיתיות בזמן שכל מקור עונה, ורשימת המקורות עם התוצאה של כל אחד.
import { useEffect, useMemo, useRef, useState } from "react";
import { SCAN_SOURCES } from "@/lib/source-catalog";

export interface ScanState {
  address: string;
  at?: { lat: number; lng: number };
  events: Record<string, { ok: boolean; ms: number; summary: string; points?: { lat: number; lng: number }[]; seq: number }>;
  done?: { id: string; score: number; verdict: string; ms: number };
  error?: string;
}

const GROUP_COLOR: Record<string, string> = { planning: "#257de0", life: "#00a888", environment: "#f47230" };
const GROUP_LABEL: Record<string, string> = { planning: "תכנון", life: "שירותים ותחבורה", environment: "סביבה" };
const R = 800, SIZE = 360, C = SIZE / 2, PX = 160 / R;

export function LiveScan({ state, onOpen, onCancel }: { state: ScanState; onOpen: () => void; onCancel: () => void }) {
  const [elapsed, setElapsed] = useState(0);
  const start = useRef(Date.now());
  useEffect(() => {
    if (state.done || state.error) return;
    const t = setInterval(() => setElapsed(Date.now() - start.current), 100);
    return () => clearInterval(t);
  }, [state.done, state.error]);

  const answered = Object.values(state.events).filter((e) => e.ok).length;
  const reported = Object.keys(state.events).length;
  const total = SCAN_SOURCES.length;

  const dots = useMemo(() => {
    if (!state.at) return [];
    const { lat, lng } = state.at, k = 111_320, kx = k * Math.cos((lat * Math.PI) / 180);
    const out: { x: number; y: number; c: string; d: number; key: string }[] = [];
    for (const src of SCAN_SOURCES) {
      const e = state.events[src.id];
      if (!e?.points) continue;
      const c = GROUP_COLOR[src.group === "security" ? "life" : src.group] ?? "#257de0";
      e.points.forEach((p, i) => {
        const dx = (p.lng - lng) * kx, dy = (p.lat - lat) * k;
        if (dx * dx + dy * dy > R * R * 1.1) return;
        out.push({ x: C + dx * PX, y: C - dy * PX, c, d: i * 18, key: `${src.id}-${i}` });
      });
    }
    return out;
  }, [state.at, state.events]);

  const finished = !!state.done;
  return (
    <div className="scan-overlay" role="dialog" aria-modal="true" aria-labelledby="scan-title">
      <div className={`scan2 ${finished ? "is-done" : ""}`}>
        <div className="scan2-map">
          <svg viewBox={`0 0 ${SIZE} ${SIZE}`} style={{ direction: "ltr" }} role="img" aria-label={`מפת הסריקה: ${dots.length} נקודות שנמצאו סביב הנכס`}>
            <defs>
              <pattern id="scan-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="rgba(11,127,120,.10)" strokeWidth="1" /></pattern>
              <radialGradient id="scan-wedge" cx="0" cy="0" r="1"><stop offset="0" stopColor="rgba(11,127,120,.0)" /><stop offset="1" stopColor="rgba(11,127,120,.22)" /></radialGradient>
              <clipPath id="scan-clip"><circle cx={C} cy={C} r={C - 6} /></clipPath>
            </defs>
            <g clipPath="url(#scan-clip)">
              <rect width={SIZE} height={SIZE} fill="#f7fafc" />
              <rect width={SIZE} height={SIZE} fill="url(#scan-grid)" />
              {[200, 400, 800].map((m, i) => (
                <circle key={m} className={`scan-ring ${state.at ? "on" : ""}`} style={{ animationDelay: `${i * 160}ms` }} cx={C} cy={C} r={m * PX} fill="none" stroke="#0a2540" strokeOpacity={m === 800 ? ".35" : ".18"} strokeWidth="1" pathLength={100} />
              ))}
              {!finished && <g className="scan-sweep" style={{ transformOrigin: `${C}px ${C}px` }}><path d={`M${C} ${C} L${C} ${C - 170} A170 170 0 0 1 ${C + 120} ${C - 120} Z`} fill="url(#scan-wedge)" /></g>}
              {dots.map((d) => <circle key={d.key} className="scan-dot" style={{ animationDelay: `${d.d}ms` }} cx={d.x} cy={d.y} r="3.4" fill={d.c} stroke="#fff" strokeWidth="1.2" />)}
            </g>
            {state.at && (
              <g className="scan-pin" transform={`translate(${C} ${C})`}>
                <circle r="16" fill="rgba(10,37,64,.10)" />
                <path d="M0 -11 L9 -3 V8 H-9 V-3 Z" fill="#0a2540" />
                <rect x="-2.5" y="2" width="5" height="6" fill="#f7fafc" />
              </g>
            )}
            <text x={C + 4} y={C - 200 * PX - 4} fontSize="10" fill="#3b4c60" opacity={state.at ? 1 : 0}>200 מ'</text>
            <text x={C + 4} y={C - 400 * PX - 4} fontSize="10" fill="#3b4c60" opacity={state.at ? 1 : 0}>400 מ'</text>
          </svg>
          <ul className="scan2-legend" aria-label="מקרא">
            {Object.entries(GROUP_COLOR).map(([g, c]) => <li key={g}><i style={{ background: c }} />{GROUP_LABEL[g]}</li>)}
          </ul>
        </div>

        <div className="scan2-side">
          <p className="scan2-kicker">{finished ? "הסריקה הסתיימה" : state.error ? "הסריקה נעצרה" : "סורקים עכשיו"}</p>
          <h2 id="scan-title" className="display scan2-addr">{state.address}</h2>
          <div className="scan2-meter" aria-live="polite">
            <b className="display">{answered}</b><span>/{total} מקורות ענו</span>
            <span className="scan2-time">{((state.done?.ms ?? elapsed) / 1000).toFixed(1)} שנ'</span>
          </div>
          <div className="scan2-bar"><i style={{ width: `${(reported / total) * 100}%` }} /></div>

          <ol className="scan2-list">
            {SCAN_SOURCES.map((s) => {
              const e = state.events[s.id];
              const st = !e ? "wait" : e.ok ? "ok" : "fail";
              return (
                <li key={s.id} className={`scan2-row ${st}`}>
                  <span className="scan2-ic" aria-hidden="true">{st === "ok" ? "✓" : st === "fail" ? "–" : ""}</span>
                  <span className="scan2-name">{s.label}<small>{s.org}</small></span>
                  <span className="scan2-res">{e ? e.summary : "ממתין…"}{e && <small>{e.ms < 1000 ? `${e.ms} מ"ש` : `${(e.ms / 1000).toFixed(1)} שנ'`}</small>}</span>
                </li>
              );
            })}
          </ol>

          {state.error && (
            <div role="alert" className="scan2-end">
              <p style={{ color: "var(--bad)" }}>{state.error}</p>
              <button className="btn ghost sm" onClick={onCancel}>חזרה לחיפוש</button>
            </div>
          )}
          {finished && (
            <div className="scan2-end">
              <p>{answered} מקורות ציבוריים ענו · {dots.length} נקודות על המפה. התדריך נפתח…</p>
              <button className="btn" onClick={onOpen} autoFocus>פתחו את התדריך</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** מריץ את הסריקה מול נקודת הקצה הזורמת, עם נפילה חזרה לבקשה רגילה */
export async function runScan(body: unknown, on: (fn: (s: ScanState) => ScanState) => void): Promise<string> {
  const res = await fetch("/api/reports/stream", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok || !res.body) {
    const d = await res.json().catch(() => ({}));
    throw new Error(d.error ?? "הסריקה נכשלה");
  }
  const reader = res.body.getReader(), dec = new TextDecoder();
  let buf = "", seq = 0, id = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      const m = JSON.parse(line);
      if (m.type === "source") {
        const n = seq++;
        on((s) => ({ ...s, at: m.at ?? s.at, events: { ...s.events, [m.id]: { ok: m.ok, ms: m.ms, summary: m.summary, points: m.points, seq: n } } }));
      } else if (m.type === "done") {
        id = m.id;
        on((s) => ({ ...s, done: { id: m.id, score: m.score, verdict: m.verdict, ms: m.ms } }));
      } else if (m.type === "error") throw new Error(m.error);
    }
  }
  if (!id) throw new Error("הסריקה לא הושלמה — נסו שוב");
  return id;
}
