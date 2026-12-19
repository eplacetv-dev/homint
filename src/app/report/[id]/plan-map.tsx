"use client";
// מפת תכנון עתידי אמיתית: לוויין (Esri) / רחובות (OSM), הנכס, טבעות מרחק ופוליגוני התוכניות.
// בפרודקשן: להחליף את שכבת הלוויין באורתופוטו של מפ"י דרך GovMap (דורש טוקן ורישוי),
// או ב-Google Maps אם מוגדר NEXT_PUBLIC_GOOGLE_MAPS_KEY (ראו README).
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { PlanItem } from "@/lib/types";

const COLORS: Record<PlanItem["kind"], string> = {
  "urban-renewal": "#14b8a6",
  tower: "#ffb547",
  transit: "#22c55e",
  road: "#ff6b7a",
  public: "#a68bff",
  other: "#eaf1fb",
};

export function PlanMap({ lat, lng, plans, label }: { lat: number; lng: number; plans: PlanItem[]; label: string }) {
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let map: import("leaflet").Map | undefined;
    let cancelled = false;
    (async () => {
      const L = await import("leaflet");
      if (cancelled || !el.current) return;
      const sat = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
        maxZoom: 19, attribution: "Imagery © Esri, Maxar, Earthstar Geographics",
      });
      const roads = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19 });
      const osm = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" });
      map = L.map(el.current, { layers: [sat, roads], scrollWheelZoom: false });
      L.control.layers({ "לוויין (תצ\"א)": sat, "מפת רחובות": osm }, { "כבישים": roads }, { position: "topleft" }).addTo(map);

      const tag = (ll: [number, number], text: string, color: string) =>
        L.marker(ll, {
          icon: L.divIcon({ className: "", iconAnchor: [0, 0], html: `<div style="background:rgba(6,10,18,.92);border:1px solid ${color};border-radius:6px;padding:3px 8px;color:#e6eef8;font:600 12px Heebo;white-space:nowrap">${escapeHtml(text)}</div>` }),
        }).addTo(map!);

      const bounds = L.latLngBounds([[lat, lng]]);
      for (const p of plans) {
        if (!p.polygon?.length) continue;
        const color = COLORS[p.kind];
        const shape = p.kind === "road"
          ? L.polyline(p.polygon, { color, weight: 7, dashArray: "14 10" })
          : L.polygon(p.polygon, { color, weight: 3, fillOpacity: p.kind === "urban-renewal" ? 0.16 : 0.32, dashArray: p.kind === "urban-renewal" ? "8 6" : undefined });
        shape.bindPopup(`<div dir="rtl" style="font-family:Heebo;max-width:240px"><b>${escapeHtml(p.name)}</b><br>${escapeHtml(p.status)} · ${p.distanceM} מ'${p.meaning ? `<br><span style="font-size:12px">${escapeHtml(p.meaning)}</span>` : ""}<br><small>${escapeHtml(p.source.name)}</small></div>`).addTo(map);
        tag(p.polygon[p.polygon.length > 2 ? 2 : 0], p.name, color);
        p.polygon.forEach((pt) => bounds.extend(pt));
      }
      [100, 250, 500].forEach((r) => L.circle([lat, lng], { radius: r, color: "#e6eef8", weight: 1, opacity: 0.6, fill: false, dashArray: "3 6" }).addTo(map!));
      L.marker([lat, lng], {
        icon: L.divIcon({ className: "", iconSize: [22, 22], iconAnchor: [11, 11], html: '<div style="width:22px;height:22px;border-radius:50%;background:#0b7f78;border:3px solid #fff;box-shadow:0 0 0 6px rgba(var(--accent-rgb), .35),0 0 24px #14b8a6"></div>' }),
      }).addTo(map).bindPopup(escapeHtml(label));
      map.fitBounds(bounds.pad(0.15));
    })();
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [lat, lng, plans, label]);

  return <div ref={el} role="region" aria-label="מפת הנכס ותוכניות עתידיות" style={{ height: 460, borderRadius: 14, overflow: "hidden", border: "1px solid var(--line2)" }} />;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
