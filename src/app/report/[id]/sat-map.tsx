"use client";
// הנכס על תצלום אוויר: סיכה על הבית, ריבועים לכל מה שמסביב, ומצב "תכנון" שמציג את כל התוכניות לפי שלב.
import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PlanItem } from "@/lib/types";
import { planStage, STAGE, type PlanStage } from "@/lib/plan-stage";

type Poi = { kind: string; name: string; lat: number; lng: number; d: number };
const GROUPS: { id: string; label: string; color: string; kinds: string[]; shape: "sq" | "dia" }[] = [
  { id: "transit", label: "תחבורה ציבורית", color: "#257de0", kinds: ["bus", "rail", "lrt", "brt"], shape: "sq" },
  { id: "edu", label: "חינוך", color: "#f47230", kinds: ["school", "kinder"], shape: "sq" },
  { id: "life", label: "פארקים, בריאות וקניות", color: "#00a888", kinds: ["park", "clinic", "shop", "shelter"], shape: "sq" },
  { id: "risk", label: "אנטנות ותחנות דלק", color: "#ee7fac", kinds: ["antenna", "fuel"], shape: "dia" },
];
const KIND_NAME: Record<string, string> = { bus: "תחנת אוטובוס", rail: "רכבת", lrt: "רכבת קלה", brt: "BRT", school: "בית ספר", kinder: "גן ילדים", park: "פארק", clinic: "בריאות", shop: "סופרמרקט", shelter: "מקלט", antenna: "אנטנה סלולרית", fuel: "תחנת דלק" };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const PIN = `<svg width="38" height="48" viewBox="0 0 38 48" aria-hidden="true"><path d="M19 47C19 47 3 29.5 3 18.5a16 16 0 0 1 32 0C35 29.5 19 47 19 47Z" fill="#0a2540" stroke="#fff" stroke-width="2.5"/><path d="M19 10.5l8 6.6V26H11v-8.9Z" fill="#fff"/><rect x="16.6" y="20" width="4.8" height="6" fill="#0a2540"/></svg>`;

const NO_POIS: Poi[] = [];
const NO_PLANS: PlanItem[] = [];

export function SatMap({ lat, lng, label, pois = NO_POIS, plans = NO_PLANS, mode, height = 520 }: {
  lat: number; lng: number; label: string; pois?: Poi[]; plans?: PlanItem[]; mode: "area" | "plans"; height?: number;
}) {
  const el = useRef<HTMLDivElement>(null);
  const layers = useRef<Record<string, import("leaflet").LayerGroup>>({});
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const [off, setOff] = useState<Record<string, boolean>>({});
  const [selected, setSelected] = useState<string | null>(null);
  // F19 — רדיוס לבחירה (קו אווירי). הנקודות נאספות עד ~900 מ'.
  const [radius, setRadius] = useState(500);
  const [ready, setReady] = useState(0);
  const markers = useRef<{ m: import("leaflet").Marker; d: number; g: string }[]>([]);
  const radiusRef = useRef<{ c?: import("leaflet").Circle; L?: typeof import("leaflet") }>({});

  const planRows = useMemo(() => plans.map((p) => ({ p, stage: planStage(p) })), [plans]);
  const groups = mode === "area"
    ? GROUPS.map((g) => ({ id: g.id, label: g.label, color: g.color, shape: g.shape, n: pois.filter((x) => g.kinds.includes(x.kind) && x.d <= radius).length })).filter((g) => pois.some((x) => GROUPS.find((y) => y.id === g.id)!.kinds.includes(x.kind)))
    : (Object.keys(STAGE) as PlanStage[]).map((s) => ({ id: s, label: STAGE[s].label, color: STAGE[s].color, shape: "sq" as const, n: planRows.filter((r) => r.stage === s).length })).filter((g) => g.n);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = await import("leaflet");
      if (cancelled || !el.current) return;
      const sat = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "תצ\"א © Esri, Maxar, Earthstar Geographics" });
      const roads = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, opacity: 0.7 });
      const osm = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" });
      const map = L.map(el.current, { layers: [sat, roads], scrollWheelZoom: false, zoomControl: true, attributionControl: true });
      map.setView([lat, lng], 16); // חייבים מבט התחלתי לפני ציור צורות
      mapRef.current = map;
      L.control.layers({ "תצלום אוויר": sat, "מפת רחובות": osm }, { "שמות רחובות": roads }, { position: "topleft" }).addTo(map);
      const bounds = L.latLngBounds([[lat, lng]]);
      const ring = (r: number) => {
        L.circle([lat, lng], { radius: r, color: "#fff", weight: 1.6, opacity: 0.9, fill: false, dashArray: "5 6", interactive: false }).addTo(map);
        const north = L.latLng(lat, lng).toBounds(r * 2).getNorth();
        L.marker([north, lng], { interactive: false, icon: L.divIcon({ className: "", iconSize: [52, 18], iconAnchor: [26, 9], html: `<span class="sat-ring">${r} מ'</span>` }) }).addTo(map);
      };

      if (mode === "area") {
        radiusRef.current.L = L;
        markers.current = [];
        for (const g of GROUPS) {
          const lg = L.layerGroup().addTo(map);
          layers.current[g.id] = lg;
          pois.filter((x) => g.kinds.includes(x.kind)).forEach((x, i) => {
            const m = L.marker([x.lat, x.lng], {
              icon: L.divIcon({ className: "sat-poi", iconSize: [16, 16], iconAnchor: [8, 8], html: `<span class="sat-sq ${g.shape}" style="--c:${g.color};--i:${Math.min(i, 20)}"></span>` }),
              title: `${KIND_NAME[x.kind] ?? x.kind}${x.name ? ` · ${x.name}` : ""} · ${x.d} מ'`,
            }).bindTooltip(`<b>${esc(KIND_NAME[x.kind] ?? x.kind)}</b>${x.name ? `<br>${esc(x.name)}` : ""}<br>${x.d} מ' מהבית`, { direction: "top", offset: [0, -8] });
            lg.addLayer(m);
            markers.current.push({ m, d: x.d, g: g.id });
          });
        }
      } else {
        for (const s of Object.keys(STAGE) as PlanStage[]) layers.current[s] = L.layerGroup().addTo(map);
        for (const { p, stage } of planRows) {
          if (!p.polygon?.length) continue;
          const c = STAGE[stage].color;
          const shape = p.kind === "road" && stage !== "national"
            ? L.polyline(p.polygon, { color: c, weight: 6, dashArray: "12 8" })
            : L.polygon(p.polygon, { color: c, weight: 2.5, fillColor: c, fillOpacity: stage === "national" ? 0.12 : 0.28, dashArray: stage === "national" ? "8 6" : undefined });
          shape.bindPopup(`<div dir="rtl" class="sat-pop"><span style="color:${c}">● ${STAGE[stage].label}</span><b>${esc(p.name)}</b><span>${esc(p.id)} · ${p.distanceM ? `${p.distanceM} מ' מהבית` : "הבית בתוך התוכנית"}</span>${p.meaning ? `<p>${esc(p.meaning.slice(0, 220))}</p>` : ""}${p.eta ? `<small>${esc(p.eta)}</small>` : ""}${p.source.url ? `<a href="${esc(p.source.url)}" target="_blank" rel="noopener">לתוכנית במבא"ת ↗</a>` : ""}</div>`, { maxWidth: 280 });
          shape.on("click", () => setSelected(p.id));
          layers.current[stage].addLayer(shape);
        }
        [100, 250, 500].forEach(ring);
        bounds.extend(L.latLng(lat, lng).toBounds(1050)); // מסגרת: רדיוס 500 מ'
      }
      L.marker([lat, lng], { icon: L.divIcon({ className: "sat-pin", iconSize: [38, 48], iconAnchor: [19, 47], html: PIN }), zIndexOffset: 1000, title: label })
        .addTo(map).bindTooltip(esc(label), { direction: "top", offset: [0, -46], permanent: false });
      if (mode === "plans") map.fitBounds(bounds.pad(0.08), { maxZoom: 17 });
      // במצב "סביבה" הרדיוס והמסגרת נקבעים באפקט הייעודי למטה
      setReady((n) => n + 1);
    })();
    return () => { cancelled = true; mapRef.current?.remove(); mapRef.current = null; layers.current = {}; markers.current = []; radiusRef.current = {}; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lng, label, pois, planRows, mode]); // מערכים יציבים: ברירות מחדל קבועות מחוץ לרכיב, אחרת המפה נבנית מחדש בלולאה

  // מצב "סביבה": מציגים רק נקודות בתוך הרדיוס ובשכבות הדלוקות, ומתמקדים ברדיוס
  useEffect(() => {
    const map = mapRef.current, L = radiusRef.current.L;
    if (!map || !L || mode !== "area") return;
    for (const { m, d, g } of markers.current) {
      const lg = layers.current[g];
      const show = !off[g] && d <= radius;
      if (show && !lg.hasLayer(m)) lg.addLayer(m);
      if (!show && lg.hasLayer(m)) lg.removeLayer(m);
    }
    radiusRef.current.c?.remove();
    radiusRef.current.c = L.circle([lat, lng], { radius, color: "#fff", weight: 2, opacity: 0.95, fillColor: "#fff", fillOpacity: 0.06, interactive: false }).addTo(map);
    map.fitBounds(radiusRef.current.c.getBounds().pad(0.06), { maxZoom: 18 });
  }, [radius, off, ready, mode, lat, lng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || mode === "area") return;
    for (const [id, lg] of Object.entries(layers.current)) {
      if (off[id] && map.hasLayer(lg)) map.removeLayer(lg);
      if (!off[id] && !map.hasLayer(lg)) map.addLayer(lg);
    }
  }, [off, mode]);

  const g = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  const sv = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`;
  return (
    <figure className="sat">
      <div ref={el} className="sat-map" style={{ height }} role="region" aria-label={mode === "area" ? `תצלום אוויר של ${label} והסביבה` : `תוכניות הבנייה סביב ${label} על תצלום אוויר`} />
      <figcaption className="sat-bar">
        <div className="sat-legend" role="group" aria-label="הצגה והסתרה של שכבות">
          <span className="sat-me">{/* סיכת הבית */}<svg width="14" height="18" viewBox="0 0 38 48" aria-hidden="true"><path d="M19 47C19 47 3 29.5 3 18.5a16 16 0 0 1 32 0C35 29.5 19 47 19 47Z" fill="#0a2540" /></svg>הנכס</span>
          {groups.map((x) => (
            <button key={x.id} type="button" className="sat-chip" aria-pressed={!off[x.id]} onClick={() => setOff((o) => ({ ...o, [x.id]: !o[x.id] }))}>
              <i className={x.shape} style={{ background: x.color }} />{x.label}<b>{x.n}</b>
            </button>
          ))}
        </div>
        {mode === "area" && (
          <div className="sat-radius no-print" role="radiogroup" aria-label="רדיוס בקו אווירי">
            <span className="muted">רדיוס (קו אווירי):</span>
            {[100, 250, 500, 1000].map((r) => <button key={r} type="button" role="radio" aria-checked={radius === r} onClick={() => setRadius(r)}>{r === 1000 ? "1 ק\"מ" : `${r} מ'`}</button>)}
          </div>
        )}
        <div className="sat-links no-print">
          <a href={g} target="_blank" rel="noopener noreferrer">פתחו ב-Google Maps ↗</a>
          <a href={sv} target="_blank" rel="noopener noreferrer">Street View ↗</a>
        </div>
      </figcaption>
      {mode === "area" && (
        <details className="acc sat-list no-print">
          <summary><b>רשימת המקומות ברדיוס {radius === 1000 ? "1 ק\"מ" : `${radius} מ'`}</b><span className="muted" style={{ fontSize: 13 }}>חלופה למפה · {pois.filter((x) => x.d <= radius && !GROUPS.some((g) => off[g.id] && g.kinds.includes(x.kind))).length} מקומות</span></summary>
          <div className="acc-body">
            <table className="t">
              <caption className="sr-only">מקומות סביב הנכס לפי מרחק</caption>
              <thead><tr><th scope="col">סוג</th><th scope="col">שם</th><th scope="col">מרחק אווירי</th></tr></thead>
              <tbody>{pois.filter((x) => x.d <= radius && !GROUPS.some((g) => off[g.id] && g.kinds.includes(x.kind))).sort((a, b) => a.d - b.d).map((x, i) => (
                <tr key={i}><td>{KIND_NAME[x.kind] ?? x.kind}</td><td>{x.name || "—"}</td><td className="num">{x.d} מ'</td></tr>
              ))}</tbody>
            </table>
            <p className="muted" style={{ fontSize: 13 }}>מרחק בקו אווירי. מסלול הליכה בפועל יכול להיות ארוך יותר (כביש ראשי, מסילה, גדר).</p>
          </div>
        </details>
      )}
      {selected && mode === "plans" && <span className="sr-only" aria-live="polite">נבחרה תוכנית {selected}</span>}
    </figure>
  );
}
