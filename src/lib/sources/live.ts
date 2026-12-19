// מקורות אמת לתדריך חי. כל פונקציה מחזירה נתונים + SourceRef, או null כשהמקור לא זמין
// (ואז המנוע מסמן "לא נבדק" — לעולם לא ממציא נתון).
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { SourceRef } from "../types";
import { distM, distToPolygonM, itmToWgs, mercToWgs } from "./geo";
import { fetchJson, now } from "./http";

const ref = (id: string, name: string, url?: string, dataDate?: string): SourceRef => ({ id, name, url, dataDate, retrievedAt: now() });
// מזדהים מול השירותים הציבוריים (מדיניות Nominatim מחייבת זיהוי ברור של האפליקציה)
const UA = { "User-Agent": `HOMINT/1.0 (property due-diligence app${process.env.APP_URL ? "; +" + process.env.APP_URL : ""})` };

// ═════════ גיאוקודינג ═════════
export interface GeoHit { normalizedAddress: string; city: string; neighborhood?: string; lat: number; lng: number; precision: "address" | "street" | "area"; source: SourceRef }

/** GovMap (חיפוש הכתובות הממשלתי) → קואורדינטות; Nominatim (OSM) → עיר ושכונה, וגיבוי. */
export async function geocodeIL(input: string): Promise<GeoHit> {
  type GovHit = { text: string; type: string; shape: string };
  let gov: GovHit | undefined;
  try {
    const r = await fetchJson<{ results?: GovHit[] }>("https://www.govmap.gov.il/api/search-service/autocomplete", {
      method: "POST", headers: { "content-type": "application/json", ...UA },
      body: JSON.stringify({ searchText: input, language: "he", isAccurate: false, maxResults: 5 }), timeoutMs: 10_000,
    });
    gov = r.results?.find((h) => h.type === "address") ?? r.results?.find((h) => /street|road/.test(h.type));
  } catch { /* נמשיך ל-Nominatim */ }

  if (gov) {
    const m = gov.shape.match(/POINT\(([\d.]+) ([\d.]+)\)/);
    if (m) {
      const [lat, lng] = mercToWgs(Number(m[1]), Number(m[2]));
      const rev = await reverseOSM(lat, lng).catch(() => null);
      const cityFromText = gov.text.match(/\d+[א-ת]?\s+(.+)$/)?.[1]?.trim() ?? "";
      return {
        normalizedAddress: gov.text, city: cityFromText || rev?.city || "", neighborhood: rev?.neighborhood, lat, lng,
        precision: gov.type === "address" ? "address" : "street",
        source: ref("govmap", "GovMap · מערכת המפות הממשלתית (איתור כתובת)", "https://www.govmap.gov.il"),
      };
    }
  }

  type NomHit = { lat: string; lon: string; display_name: string; addresstype?: string; address?: Record<string, string> };
  const hits = await fetchJson<NomHit[]>(
    "https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=il&accept-language=he&limit=1&q=" + encodeURIComponent(input),
    { headers: UA },
  );
  if (!hits.length) throw new Error("הכתובת לא נמצאה. נסו בפורמט: רחוב ומספר, עיר");
  const h = hits[0], a = h.address ?? {};
  return {
    normalizedAddress: [a.road, a.house_number].filter(Boolean).join(" ") + (a.city || a.town ? `, ${a.city ?? a.town}` : "") || h.display_name,
    city: a.city ?? a.town ?? a.village ?? "", neighborhood: a.suburb ?? a.neighbourhood ?? a.quarter,
    lat: Number(h.lat), lng: Number(h.lon), precision: a.house_number ? "address" : a.road ? "street" : "area",
    source: ref("osm-nominatim", "OpenStreetMap · Nominatim (איתור כתובת)", "https://www.openstreetmap.org"),
  };
}

async function reverseOSM(lat: number, lng: number): Promise<{ city: string; neighborhood?: string }> {
  const r = await fetchJson<{ address?: Record<string, string> }>(
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=he&zoom=16&lat=${lat}&lon=${lng}`, { headers: UA, timeoutMs: 8_000 });
  const a = r.address ?? {};
  return { city: a.city ?? a.town ?? a.village ?? "", neighborhood: a.suburb ?? a.neighbourhood ?? a.quarter };
}

// ═════════ data.gov.il — מאגרים ארציים, נשמרים במטמון מקומי ═════════
const CACHE_DIR = join(process.cwd(), ".data", "cache");
const DATASET_TTL = 7 * 24 * 3600 * 1000;
const mem = new Map<string, Promise<Record<string, unknown>[]>>();

export async function govDataset(key: string, resourceId: string, fields: string[]): Promise<Record<string, unknown>[]> {
  if (!mem.has(key)) {
    const p = (async () => {
      const file = join(CACHE_DIR, `${key}.json`);
      try {
        const s = await stat(file);
        if (Date.now() - s.mtimeMs < DATASET_TTL) return JSON.parse(await readFile(file, "utf8")) as Record<string, unknown>[];
      } catch { /* אין מטמון */ }
      const rows: Record<string, unknown>[] = [];
      for (let offset = 0; offset < 200_000; offset += 32_000) {
        const u = new URL("https://data.gov.il/api/3/action/datastore_search");
        u.searchParams.set("resource_id", resourceId);
        u.searchParams.set("limit", "32000");
        u.searchParams.set("offset", String(offset));
        u.searchParams.set("fields", fields.join(","));
        const d = await fetchJson<{ result: { records: Record<string, unknown>[]; total: number } }>(u.toString(), { headers: UA, timeoutMs: 60_000, cacheKey: `ds-${key}-${offset}` });
        rows.push(...d.result.records);
        if (rows.length >= d.result.total || !d.result.records.length) break;
      }
      await mkdir(CACHE_DIR, { recursive: true });
      await writeFile(file, JSON.stringify(rows));
      return rows;
    })();
    p.catch(() => mem.delete(key)); // כישלון — ננסה שוב בפעם הבאה
    mem.set(key, p);
  }
  return mem.get(key)!;
}

export const DATASETS = {
  bus: { id: "e873e6a2-66c1-494f-a677-f5e77348edb0", fields: ["StationId", "CityName", "StationTypeName", "Lat", "Long"], page: "https://data.gov.il/dataset/bus_stops" },
  edu: { id: "2055063b-93e8-4d6a-b2c5-c253d18c0cf6", fields: ["SEMEL_MOSAD", "SHEM_MOSAD", "TEUR_TAT_SUG_MISGERET", "TEUR_SHLAV_HINUH", "TEUR_PIKOH1", "X", "Y"], page: "https://data.gov.il/dataset/mosdot_edu" },
  antennas: { id: "8935c8e5-ec77-421f-af86-d970583195f8", fields: ["חברה", "כתובת האתר", "X_ITM", "Y_ITM", "סוג אתר", "תוצאה מירבית ב% ביחס לסף הבריאות", "טכנולוגיית שידור"], page: "https://data.gov.il/dataset/antennaactive" },
  fuel: { id: "5537a0ef-3eeb-449c-90c8-51e27564f0cb", fields: ["חברה", "שם_תחנה", "כתובת", "נ.צ. אורך", "נ.צ. רוחב"], page: "https://data.gov.il/dataset/gas-station" },
} as const;

/** הורדה מוקדמת של המאגרים (כדי שהתדריך הראשון לא יחכה) */
export function warmDatasets() {
  for (const [k, d] of Object.entries(DATASETS)) govDataset(k, d.id, [...d.fields]).catch(() => {});
}

export interface Near<T> { item: T; d: number }
/** נקודת עניין עם מיקום — למפת הסביבה בתדריך */
export interface Poi { kind: "bus" | "rail" | "lrt" | "brt" | "school" | "kinder" | "antenna" | "fuel" | "park" | "shelter" | "clinic" | "shop"; name: string; lat: number; lng: number; d: number }
const nearest = <T>(list: Near<T>[]) => list.sort((a, b) => a.d - b.d);

export interface TransitData {
  busStops400: number; busStops800: number; nearestBusM?: number;
  rail?: { name: string; d: number }; lightRail?: { name: string; d: number }; brt?: { d: number };
  points: Poi[]; source: SourceRef;
}
export async function transitAround(lat: number, lng: number): Promise<TransitData> {
  const rows = await govDataset("bus", DATASETS.bus.id, [...DATASETS.bus.fields]);
  const all = nearest(rows.map((r) => ({ item: r, d: distM(lat, lng, Number(r.Lat), Number(r.Long)) })).filter((x) => x.d < 3000));
  const bus = all.filter((x) => ["תחנה רגילה", "מסוף"].includes(String(x.item.StationTypeName)));
  const type = (x: (typeof all)[number]) => String(x.item.StationTypeName);
  const rail = all.find((x) => type(x) === "רכבת ישראל" || type(x) === "גבול תחנת רכבת");
  const lrt = all.find((x) => type(x).includes("רכבת קלה") || type(x).includes("רקל"));
  const brt = all.find((x) => String(x.item.StationTypeName).includes("BRT"));
  return {
    busStops400: bus.filter((x) => x.d <= 400).length, busStops800: bus.filter((x) => x.d <= 800).length, nearestBusM: bus[0]?.d,
    rail: rail ? { name: `תחנת רכבת (${rail.item.CityName})`, d: rail.d } : undefined,
    lightRail: lrt ? { name: "תחנת רכבת קלה", d: lrt.d } : undefined,
    brt: brt ? { d: brt.d } : undefined,
    points: [
      ...bus.filter((x) => x.d <= 600).slice(0, 40).map((x) => ({ kind: "bus" as const, name: String(x.item.StationName ?? "תחנת אוטובוס"), lat: Number(x.item.Lat), lng: Number(x.item.Long), d: Math.round(x.d) })),
      ...(rail ? [{ kind: "rail" as const, name: `תחנת רכבת (${rail.item.CityName})`, lat: Number(rail.item.Lat), lng: Number(rail.item.Long), d: Math.round(rail.d) }] : []),
      ...(lrt ? [{ kind: "lrt" as const, name: String(lrt.item.StationName ?? "רכבת קלה"), lat: Number(lrt.item.Lat), lng: Number(lrt.item.Long), d: Math.round(lrt.d) }] : []),
      ...(brt ? [{ kind: "brt" as const, name: String(brt.item.StationName ?? "BRT"), lat: Number(brt.item.Lat), lng: Number(brt.item.Long), d: Math.round(brt.d) }] : []),
    ],
    source: ref("mot-stops", "משרד התחבורה · תחנות תחבורה ציבורית", DATASETS.bus.page),
  };
}

export interface EduPlace { name: string; type: string; stage: string; sector: string; d: number }
export interface EduData { schools: EduPlace[]; kindergartens: number; daycare: number; points: Poi[]; source: SourceRef }
export async function educationAround(lat: number, lng: number): Promise<EduData> {
  const rows = await govDataset("edu", DATASETS.edu.id, [...DATASETS.edu.fields]);
  const near = rows.map((r) => {
    const [la, ln] = itmToWgs(Number(r.X), Number(r.Y));
    return { r, d: distM(lat, lng, la, ln), la, ln };
  }).filter((x) => x.d <= 1200).sort((a, b) => a.d - b.d);
  const schools = near.filter((x) => x.r.TEUR_TAT_SUG_MISGERET === "בית ספר").map((x) => ({
    name: String(x.r.SHEM_MOSAD), type: "בית ספר", stage: String(x.r.TEUR_SHLAV_HINUH), sector: String(x.r.TEUR_PIKOH1), d: x.d,
  }));
  return {
    schools,
    kindergartens: near.filter((x) => x.d <= 600 && ["גן ילדים", "אשכול גנים"].includes(String(x.r.TEUR_TAT_SUG_MISGERET))).length,
    daycare: near.filter((x) => x.d <= 600 && x.r.TEUR_TAT_SUG_MISGERET === "מעון יום").length,
    points: near.filter((x) => x.d <= 800).slice(0, 50).map((x) => ({ kind: x.r.TEUR_TAT_SUG_MISGERET === "בית ספר" ? "school" as const : "kinder" as const, name: String(x.r.SHEM_MOSAD), lat: x.la, lng: x.ln, d: Math.round(x.d) })),
    source: ref("moe-institutions", "משרד החינוך · מוסדות חינוך", DATASETS.edu.page),
  };
}

export interface AntennaData { within100: { company: string; address: string; type: string; d: number; pctOfLimit?: number }[]; within250: number; points: Poi[]; source: SourceRef }
export async function antennasAround(lat: number, lng: number): Promise<AntennaData> {
  const rows = await govDataset("antennas", DATASETS.antennas.id, [...DATASETS.antennas.fields]);
  const near = rows.map((r) => {
    const [la, ln] = itmToWgs(Number(r.X_ITM), Number(r.Y_ITM));
    return { r, d: distM(lat, lng, la, ln), la, ln };
  }).filter((x) => x.d <= 250).sort((a, b) => a.d - b.d);
  return {
    within100: near.filter((x) => x.d <= 100 && !String(x.r["סוג אתר"]).includes("פנימי")).map((x) => ({
      company: String(x.r["חברה"]), address: String(x.r["כתובת האתר"]), type: String(x.r["סוג אתר"]), d: x.d,
      pctOfLimit: Number(x.r["תוצאה מירבית ב% ביחס לסף הבריאות"]) || undefined,
    })),
    within250: near.filter((x) => !String(x.r["סוג אתר"]).includes("פנימי")).length,
    points: near.filter((x) => !String(x.r["סוג אתר"]).includes("פנימי")).map((x) => ({ kind: "antenna" as const, name: `${x.r["חברה"]} · ${x.r["כתובת האתר"]}`, lat: x.la, lng: x.ln, d: Math.round(x.d) })),
    source: ref("moep-antennas", "המשרד להגנת הסביבה · אנטנות סלולריות פעילות", DATASETS.antennas.page),
  };
}

export interface FuelData { nearest?: { name: string; d: number }; within150: number; points: Poi[]; source: SourceRef }
export async function fuelAround(lat: number, lng: number): Promise<FuelData> {
  const rows = await govDataset("fuel", DATASETS.fuel.id, [...DATASETS.fuel.fields]);
  const near = rows.map((r) => ({ r, d: distM(lat, lng, Number(r["נ.צ. רוחב"]), Number(r["נ.צ. אורך"])) })).filter((x) => x.d <= 1000).sort((a, b) => a.d - b.d);
  return {
    nearest: near[0] ? { name: `${near[0].r["חברה"]} · ${near[0].r["שם_תחנה"]}`, d: near[0].d } : undefined,
    within150: near.filter((x) => x.d <= 150).length,
    points: near.slice(0, 3).map((x) => ({ kind: "fuel" as const, name: `${x.r["חברה"]} · ${x.r["שם_תחנה"]}`, lat: Number(x.r["נ.צ. רוחב"]), lng: Number(x.r["נ.צ. אורך"]), d: Math.round(x.d) })),
    source: ref("energy-fuel", "משרד האנרגיה · תחנות דלק ציבוריות", DATASETS.fuel.page),
  };
}

// ═════════ פיקוד העורף — אזור התרעה וזמן התגוננות ═════════
let alertAreas: Promise<{ name: string; zone: string; countdown: number; lat: number; lng: number }[]> | null = null;
export async function alertArea(lat: number, lng: number): Promise<{ name: string; zone: string; countdownSec: number; d: number; source: SourceRef }> {
  alertAreas ??= fetchJson<{ name: string; zone: string; countdown: number; lat: number; lng: number }[]>(
    "https://raw.githubusercontent.com/eladnava/pikud-haoref-api/master/cities.json", { timeoutMs: 20_000 },
  ).then((l) => l.filter((x) => x.lat && x.lng && x.countdown != null));
  alertAreas.catch(() => { alertAreas = null; });
  const list = await alertAreas;
  const best = list.map((a) => ({ a, d: distM(lat, lng, a.lat, a.lng) })).sort((x, y) => x.d - y.d)[0];
  return { name: best.a.name, zone: best.a.zone, countdownSec: best.a.countdown, d: best.d,
    source: ref("oref-areas", "פיקוד העורף · אזורי התרעה וזמני התגוננות", "https://www.oref.org.il") };
}

// ═════════ מינהל התכנון — XPlan, תת"לים, שימור ═════════
export const IPLAN = "https://ags.iplan.gov.il/arcgisiplan/rest/services/PlanningPublic";
export type ArcFeat = { attributes: Record<string, unknown>; geometry?: { rings?: number[][][]; paths?: number[][][] } };

export async function arcQuery(service: string, layer: number, lat: number, lng: number, radiusM: number, geometry = true): Promise<ArcFeat[]> {
  const p = new URLSearchParams({
    geometry: `${lng},${lat}`, geometryType: "esriGeometryPoint", inSR: "4326", distance: String(radiusM), units: "esriSRUnit_Meter",
    spatialRel: "esriSpatialRelIntersects", outFields: "*", returnGeometry: String(geometry), outSR: "4326", f: "json",
  });
  if (geometry) p.set("maxAllowableOffset", "0.00005");
  const d = await fetchJson<{ features?: ArcFeat[]; error?: { message: string } }>(`${IPLAN}/${service}/MapServer/${layer}/query?${p}`, { timeoutMs: 25_000 });
  if (d.error) throw new Error(d.error.message);
  return d.features ?? [];
}

export interface RawPlan {
  number: string; name: string; status: string; shortStatus: string; objectives: string; landuse: string; url?: string;
  unitsAdded: number; unitsTotal: number; approvedDate?: string; depositDate?: string; lastUpdate?: string;
  distanceM: number; polygon?: [number, number][]; isDetailed: boolean; areaDunam: number;
}
export async function plansAroundLive(lat: number, lng: number, radiusM = 500): Promise<{ plans: RawPlan[]; source: SourceRef }> {
  const feats = await arcQuery("Xplan", 1, lat, lng, radiusM);
  const ymd = (v: unknown) => (typeof v === "number" ? new Date(v).toISOString().slice(0, 10) : undefined);
  const plans = feats.map((f) => {
    const a = f.attributes;
    const ring = f.geometry?.rings?.[0]?.map(([x, y]) => [y, x] as [number, number]);
    return {
      number: String(a.pl_number ?? ""), name: String(a.pl_name ?? "תוכנית"),
      status: String(a.station_desc ?? ""), shortStatus: String(a.internet_short_status ?? a.station_desc ?? ""),
      objectives: String(a.pl_objectives ?? "").split("^").slice(-1)[0].trim().slice(0, 420),
      landuse: String(a.pl_landuse_string ?? ""), url: a.pl_url ? String(a.pl_url) : undefined,
      unitsAdded: Number(a.quantity_delta_120 ?? 0) || 0, unitsTotal: Number(a.pq_authorised_quantity_120 ?? 0) || 0,
      approvedDate: ymd(a.pl_date_8), depositDate: ymd(a.pl_last_deposit_date ?? a.depositing_date), lastUpdate: ymd(a.last_update_date),
      distanceM: ring ? distToPolygonM(lat, lng, ring) : radiusM, polygon: ring,
      isDetailed: String(a.entity_subtype_desc ?? "").includes("מפורטת"), areaDunam: Number(a.pl_area_dunam ?? 0) || 0,
    };
  });
  // תוכניות ישנות מאוד ומאושרות הן "רקע" — נשמור את הרלוונטיות: חדשות (10 שנים) או בתהליך
  const cutoff = Date.now() - 10 * 365 * 24 * 3600 * 1000;
  const relevant = plans.filter((p) => !/אישור|מאושרת/.test(p.status) || (p.approvedDate && Date.parse(p.approvedDate) > cutoff));
  relevant.sort((a, b) => a.distanceM - b.distanceM);
  return { plans: relevant.slice(0, 25), source: ref("iplan-xplan", "מינהל התכנון · XPlan (תוכניות מקוונות)", "https://mavat.iplan.gov.il") };
}

export interface NationalPlan { name: string; status: string; subject: string; remark: string; distanceM: number; polygon?: [number, number][] }
export async function nationalPlansAround(lat: number, lng: number): Promise<{ plans: NationalPlan[]; source: SourceRef }> {
  const feats = await arcQuery("ttl_all_blue_lines", 0, lat, lng, 1500);
  const plans = feats.map((f) => {
    const a = f.attributes;
    const ring = f.geometry?.rings?.[0]?.map(([x, y]) => [y, x] as [number, number]);
    return { name: String(a.plan_name ?? a.name ?? ""), status: String(a.status ?? ""), subject: String(a.subject ?? ""),
      remark: String(a.remark ?? "").trim(), distanceM: ring ? distToPolygonM(lat, lng, ring) : 1500, polygon: ring };
  }).sort((a, b) => a.distanceM - b.distanceM);
  return { plans, source: ref("iplan-ttl", "מינהל התכנון · תוכניות תשתית לאומיות (תת\"ל)", "https://mavat.iplan.gov.il") };
}

export async function conservationAt(lat: number, lng: number): Promise<{ hit: boolean; name?: string; plan?: string; source: SourceRef }> {
  const [pts, polys] = await Promise.all([arcQuery("Shimour", 1, lat, lng, 20, false), arcQuery("Shimour", 2, lat, lng, 1, false)]);
  const a = (pts[0] ?? polys[0])?.attributes;
  return { hit: !!a, name: a ? String(a.mavat_name ?? "מבנה/אתר לשימור") : undefined, plan: a ? String(a.pl_number ?? "") : undefined,
    source: ref("iplan-shimour", "מינהל התכנון · שכבת שימור", "https://www.iplan.gov.il") };
}

// ═════════ OpenStreetMap — שירותים בסביבה (Overpass) ═════════
export interface OsmData {
  parks: number; nearestParkM?: number; playgrounds: number; pharmacies: number; clinics: number; supermarkets: number;
  powerLineM?: number; mainRoadM?: number; mainRoadName?: string; railLineM?: number; shelters: number; nearestShelterM?: number; points: Poi[];
  source: SourceRef;
}
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
export async function osmAround(lat: number, lng: number): Promise<OsmData | null> {
  const q = `[out:json][timeout:20];(
    nwr(around:800,${lat},${lng})[leisure~"^(park|playground)$"];
    nwr(around:800,${lat},${lng})[amenity~"^(pharmacy|clinic|doctors|hospital)$"];
    nwr(around:800,${lat},${lng})[healthcare~"^(clinic|centre|doctor)$"];
    nwr(around:600,${lat},${lng})[shop=supermarket];
    nwr(around:400,${lat},${lng})[amenity=shelter];
    nwr(around:400,${lat},${lng})[building=bunker];
    way(around:200,${lat},${lng})[power=line];
    way(around:200,${lat},${lng})[highway~"^(motorway|trunk|primary)$"];
    way(around:300,${lat},${lng})[railway=rail];
  );out tags center 600;`;
  for (const url of OVERPASS) {
    try {
      const d = await fetchJson<{ elements: { tags?: Record<string, string>; lat?: number; lon?: number; center?: { lat: number; lon: number } }[] }>(url, {
        method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", ...UA }, body: "data=" + encodeURIComponent(q), timeoutMs: 22_000,
      });
      const el = d.elements.map((e) => ({ t: e.tags ?? {}, la: e.lat ?? e.center?.lat ?? lat, ln: e.lon ?? e.center?.lon ?? lng, d: distM(lat, lng, e.lat ?? e.center?.lat ?? lat, e.lon ?? e.center?.lon ?? lng) }));
      const pick = (f: (t: Record<string, string>) => boolean) => el.filter((e) => f(e.t)).sort((a, b) => a.d - b.d);
      const parks = pick((t) => t.leisure === "park"), shelters = pick((t) => t.amenity === "shelter" || t.building === "bunker");
      const power = pick((t) => t.power === "line"), road = pick((t) => /^(motorway|trunk|primary)$/.test(t.highway ?? "")), rail = pick((t) => t.railway === "rail");
      return {
        parks: parks.length, nearestParkM: parks[0]?.d, playgrounds: pick((t) => t.leisure === "playground").length,
        pharmacies: pick((t) => t.amenity === "pharmacy").length,
        clinics: pick((t) => /^(clinic|doctors|hospital)$/.test(t.amenity ?? "") || /^(clinic|centre|doctor)$/.test(t.healthcare ?? "")).length,
        supermarkets: pick((t) => t.shop === "supermarket").length,
        powerLineM: power[0]?.d, mainRoadM: road[0]?.d, mainRoadName: road[0]?.t.name, railLineM: rail[0]?.d,
        shelters: shelters.length, nearestShelterM: shelters[0]?.d,
        points: el.flatMap((e) => {
          const k: Poi["kind"] | null = e.t.leisure === "park" ? "park" : (e.t.amenity === "shelter" || e.t.building === "bunker") ? "shelter"
            : /^(pharmacy|clinic|doctors|hospital)$/.test(e.t.amenity ?? "") ? "clinic" : e.t.shop === "supermarket" ? "shop" : null;
          return k ? [{ kind: k, name: e.t.name ?? "", lat: e.la, lng: e.ln, d: Math.round(e.d) }] : [];
        }).slice(0, 80),
        source: ref("osm-overpass", "OpenStreetMap · שירותים ותשתיות בסביבה", "https://www.openstreetmap.org"),
      };
    } catch { /* ננסה שרת אחר */ }
  }
  return null;
}

/** מריץ מקור ומחזיר null בכישלון — כדי שמקור אחד שנפל לא יפיל את כל התדריך */
export async function safe<T>(p: Promise<T>): Promise<T | null> {
  try { return await p; } catch (e) { console.warn("[source failed]", (e as Error).message); return null; }
}
