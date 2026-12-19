// מקורות ציבוריים נוספים — חינמיים, ללא מנוי: הלמ"ס, משטרת ישראל, המשרד להגנת הסביבה, Open-Meteo, מינהל התכנון.
// כל פונקציה מחזירה נתונים אמיתיים + SourceRef, או זורקת שגיאה (ואז המנוע מסמן "לא נבדק").
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { SourceRef } from "../types";
import { distM, distToPolygonM, itmToWgs } from "./geo";
import { fetchJson, now } from "./http";
import { arcQuery, govDataset, IPLAN } from "./live";

const ref = (id: string, name: string, url?: string, dataDate?: string): SourceRef => ({ id, name, url, dataDate, retrievedAt: now() });
// מזדהים מול השירותים הציבוריים (מדיניות Nominatim מחייבת זיהוי ברור של האפליקציה)
const UA = { "User-Agent": `HOMINT/1.0 (property due-diligence app${process.env.APP_URL ? "; +" + process.env.APP_URL : ""})` };
const CACHE_DIR = join(process.cwd(), ".data", "cache");
const DAY = 24 * 3600 * 1000;

async function diskCache<T>(key: string, ttl: number, load: () => Promise<T>): Promise<T> {
  const file = join(CACHE_DIR, `${key}.json`);
  try {
    const s = await stat(file);
    if (Date.now() - s.mtimeMs < ttl) return JSON.parse(await readFile(file, "utf8")) as T;
  } catch { /* אין מטמון */ }
  const v = await load();
  await mkdir(CACHE_DIR, { recursive: true });
  await writeFile(file, JSON.stringify(v));
  return v;
}

const norm = (s: string) => s.replace(/[\s\-–־'"״׳()]/g, "").replace(/יי/g, "י").replace(/וו/g, "ו");

// ═════════ רשימת יישובים (data.gov.il) — שם עיר → סמל יישוב ונפה ═════════
const CITIES = { id: "5c78e9fa-c2e2-4771-93ff-7f400a12f7ba", fields: ["סמל_ישוב", "שם_ישוב", "שם_נפה"] };
export interface CityInfo { code: number; name: string; nafa: string }
export async function cityInfo(city: string): Promise<CityInfo> {
  const rows = await govDataset("cities", CITIES.id, CITIES.fields);
  const n = norm(city);
  const list = rows.map((r) => ({ code: Number(r["סמל_ישוב"]), name: String(r["שם_ישוב"]).trim(), nafa: String(r["שם_נפה"]).trim() }));
  const hit = list.find((c) => norm(c.name) === n) ?? list.find((c) => norm(c.name).startsWith(n) || n.startsWith(norm(c.name)));
  if (!hit) throw new Error(`city not found: ${city}`);
  return hit;
}

// ═════════ הלמ"ס — מדד מחירי הדירות (ארצי ולפי מחוז) ═════════
const DISTRICT: { id: number; name: string; nafot: string[] }[] = [
  { id: 60000, name: "מחוז ירושלים", nafot: ["ירושלים"] },
  { id: 60100, name: "מחוז הצפון", nafot: ["צפת", "כנרת", "עפולה", "עכו", "גולן", "נצרת", "יזרעאל"] },
  { id: 60200, name: "מחוז חיפה", nafot: ["חיפה", "חדרה"] },
  { id: 60300, name: "מחוז המרכז", nafot: ["השרון", "פתח תקווה", "רמלה", "רחובות"] },
  { id: 60400, name: "מחוז תל אביב", nafot: ["תל אביב", "רמת גן", "חולון"] },
  { id: 60500, name: "מחוז הדרום", nafot: ["אשקלון", "באר שבע"] },
];
export interface IndexPoint { period: string; idx: number }
export interface PriceIndexData {
  region: string; series: IndexPoint[]; national: IndexPoint[]; yoy: number; fiveY?: number; nationalYoy: number; latest: string; source: SourceRef;
}
type CbsResp = { month?: { date: { year: number; month: number; percent: number | null }[] }[]; paging?: { next_url: string | null } };
async function cbsSeries(id: number): Promise<IndexPoint[]> {
  return diskCache(`cbs-${id}`, 7 * DAY, async () => {
    const pts: { year: number; month: number; percent: number | null }[] = [];
    let url: string | null = `https://api.cbs.gov.il/index/data/price?id=${id}&format=json&download=false&startPeriod=01-2018&endPeriod=12-2030&lang=he&PageSize=200`;
    for (let i = 0; url && i < 4; i++) {
      const d: CbsResp = await fetchJson<CbsResp>(url, { headers: UA, timeoutMs: 20_000 });
      pts.push(...(d.month?.[0]?.date ?? []));
      url = d.paging?.next_url ? d.paging.next_url.replace("api.cbs.gov.il//", "api.cbs.gov.il/") : null;
    }
    if (pts.length < 13) throw new Error("cbs: short series");
    pts.sort((a, b) => a.year - b.year || a.month - b.month);
    let idx = 100;
    return pts.map((p, i) => {
      if (i > 0) idx *= 1 + (p.percent ?? 0) / 100;
      return { period: `${p.year}-${String(p.month).padStart(2, "0")}`, idx: Math.round(idx * 10) / 10 };
    });
  });
}
const change = (s: IndexPoint[], months: number) => (s.length > months ? Math.round((s[s.length - 1].idx / s[s.length - 1 - months].idx - 1) * 1000) / 10 : undefined);

export async function priceIndex(nafa?: string): Promise<PriceIndexData> {
  const d = DISTRICT.find((x) => nafa && x.nafot.some((n) => nafa.includes(n)));
  const [national, regional] = await Promise.all([cbsSeries(40010), d ? cbsSeries(d.id).catch(() => null) : Promise.resolve(null)]);
  const series = regional ?? national;
  return {
    region: regional && d ? d.name : "כלל הארץ", series, national,
    yoy: change(series, 12) ?? 0, fiveY: change(series, 60), nationalYoy: change(national, 12) ?? 0, latest: series[series.length - 1].period,
    source: ref("cbs-index", `הלמ"ס · מדד מחירי הדירות${regional && d ? ` — ${d.name}` : ""}`, "https://www.cbs.gov.il/he/Pages/search/TimeSeries.aspx", series[series.length - 1].period),
  };
}

// ═════════ משטרת ישראל — תיקי פשיעה לפי יישוב ואזור סטטיסטי (data.gov.il) ═════════
const CRIME_RES: Record<number, string> = {
  2021: "3f71fd16-25b8-4cfe-8661-e6199db3eb12", 2022: "a59f3e9e-a7fe-4375-97d0-76cea68382c1", 2023: "32aacfc9-3524-4fba-a282-3af052380244",
  2024: "5fc13c50-b6f3-4712-b831-a75e0f91a17e", 2025: "e311b6a1-be5a-4a82-8298-f3afbee07b6b",
};
const CRIME_YEAR = 2025;
export interface CrimeData {
  city: string; year: number; total: number; byYear: { year: number; n: number }[]; groups: { label: string; n: number }[];
  area?: { names: string[]; n: number; perArea: number; cityMedianPerArea: number; rankPct: number }; areas: number; source: SourceRef;
}
type DsResp = { result: { records: Record<string, unknown>[]; total: number } };
const dsUrl = (res: string, filters: object, limit: number, fields?: string, offset = 0) => {
  const u = new URL("https://data.gov.il/api/3/action/datastore_search");
  u.searchParams.set("resource_id", res);
  u.searchParams.set("filters", JSON.stringify(filters));
  u.searchParams.set("limit", String(limit));
  if (offset) u.searchParams.set("offset", String(offset));
  if (fields) u.searchParams.set("fields", fields);
  return u.toString();
};

export async function crimeAround(city: CityInfo, neighborhood?: string): Promise<CrimeData> {
  const data = await diskCache(`crime-${city.code}`, 7 * DAY, async () => {
    const byYear = await Promise.all(Object.entries(CRIME_RES).map(async ([y, res]) => {
      const d = await fetchJson<DsResp>(dsUrl(res, { YeshuvKod: city.code }, 0), { headers: UA, timeoutMs: 30_000 });
      return { year: Number(y), n: d.result.total };
    }));
    const rows: Record<string, unknown>[] = [];
    for (let off = 0; off < 120_000; off += 32_000) {
      const d = await fetchJson<DsResp>(dsUrl(CRIME_RES[CRIME_YEAR], { YeshuvKod: city.code }, 32_000, "StatisticGroup,StatisticArea", off), { headers: UA, timeoutMs: 60_000 });
      rows.push(...d.result.records);
      if (rows.length >= d.result.total || !d.result.records.length) break;
    }
    const groups = new Map<string, number>(), areas = new Map<string, number>();
    for (const r of rows) {
      const g = String(r.StatisticGroup ?? "").trim();
      if (g && g !== "שגיאת הזנה" && g !== "סעיפי הגדרה") groups.set(g, (groups.get(g) ?? 0) + 1);
      const a = String(r.StatisticArea ?? "").trim();
      if (a) areas.set(a, (areas.get(a) ?? 0) + 1);
    }
    return { byYear, groups: [...groups].map(([label, n]) => ({ label, n })).sort((a, b) => b.n - a.n), areas: [...areas].map(([name, n]) => ({ name, n })) };
  });

  let area: CrimeData["area"];
  if (neighborhood && data.areas.length >= 4) {
    const nn = norm(neighborhood);
    const hits = data.areas.filter((a) => norm(a.name).includes(nn));
    if (hits.length) {
      const sorted = data.areas.map((a) => a.n).sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      const n = hits.reduce((s, a) => s + a.n, 0), per = Math.round(n / hits.length);
      area = { names: hits.map((h) => h.name).slice(0, 4), n, perArea: per, cityMedianPerArea: median,
        rankPct: Math.round((sorted.filter((x) => x <= per).length / sorted.length) * 100) };
    }
  }
  const total = data.byYear.find((y) => y.year === CRIME_YEAR)?.n ?? 0;
  return { city: city.name, year: CRIME_YEAR, total, byYear: data.byYear.sort((a, b) => a.year - b.year), groups: data.groups, area, areas: data.areas.length,
    source: ref("police-crime", "משטרת ישראל · תיקי פשיעה לפי אזור סטטיסטי (data.gov.il)", "https://data.gov.il/dataset/crime_records_data", String(CRIME_YEAR)) };
}

// ═════════ המשרד להגנת הסביבה — אתרים עם חשד לזיהום קרקע ═════════
const SOIL = { id: "cbb2ed28-310d-4389-a1ec-64bb538fc090", fields: ["name", "address", "X", "Y", "legend", "peeilut", "stat_gas", "stat_zih"] };
export interface SoilData { sites: { address: string; type: string; status: string; d: number; lat: number; lng: number }[]; source: SourceRef }
export async function soilAround(lat: number, lng: number, radius = 500): Promise<SoilData> {
  const rows = await govDataset("soil", SOIL.id, SOIL.fields);
  const sites = rows.flatMap((r) => {
    const x = Number(r.X), y = Number(r.Y);
    if (!(x > 100_000 && y > 300_000)) return [];
    const [la, ln] = itmToWgs(x, y);
    const d = distM(lat, lng, la, ln);
    return d <= radius ? [{ address: String(r.address ?? "").trim(), type: String(r.peeilut ?? r.legend ?? "").trim(), status: String(r.stat_zih || r.stat_gas || "").trim(), d, lat: la, lng: ln }] : [];
  }).sort((a, b) => a.d - b.d);
  return { sites, source: ref("sviva-soil", "המשרד להגנת הסביבה · מאגר קרקעות חשודות כמזוהמות", "https://data.gov.il/dataset/contaminatedterrains") };
}

// ═════════ Open-Meteo — איכות אוויר (30 יום) וגובה ═════════
export interface AirData { pm25: number; pm10: number; no2: number; o3: number; days: number; source: SourceRef }
export { WHO_LIMITS as WHO } from "../who";
export async function airQuality(lat: number, lng: number): Promise<AirData> {
  const d = await fetchJson<{ hourly: Record<string, (number | null)[]> }>(
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&hourly=pm10,pm2_5,nitrogen_dioxide,ozone&past_days=30&forecast_days=0&timezone=Asia%2FJerusalem`,
    { headers: UA, timeoutMs: 15_000 });
  const avg = (k: string) => {
    const v = (d.hourly[k] ?? []).filter((x): x is number => typeof x === "number");
    if (!v.length) throw new Error("air: no data");
    return Math.round((v.reduce((s, x) => s + x, 0) / v.length) * 10) / 10;
  };
  return { pm25: avg("pm2_5"), pm10: avg("pm10"), no2: avg("nitrogen_dioxide"), o3: avg("ozone"), days: 30,
    source: ref("open-meteo-air", "Open-Meteo · מודל איכות אוויר CAMS (ממוצע 30 יום)", "https://open-meteo.com/en/docs/air-quality-api") };
}
export async function elevation(lat: number, lng: number): Promise<{ m: number; source: SourceRef }> {
  const d = await fetchJson<{ elevation: number[] }>(`https://api.open-meteo.com/v1/elevation?latitude=${lat.toFixed(5)}&longitude=${lng.toFixed(5)}`, { headers: UA, timeoutMs: 6_000 });
  if (!Number.isFinite(d.elevation?.[0])) throw new Error("elevation: none");
  return { m: Math.round(d.elevation[0]), source: ref("open-meteo-dem", "Open-Meteo · מודל גובה Copernicus DEM (90 מ')", "https://open-meteo.com/en/docs/elevation-api") };
}

// ═════════ מינהל התכנון — ייעודי קרקע סביב הנכס (דגימת רשת) ═════════
export interface LandUseData {
  radius: number; slices: { label: string; group: string; pct: number }[]; atHome?: string; coverage: number;
  cells: { lat: number; lng: number; group: string }[]; source: SourceRef;
}
const LU_GROUPS: [RegExp, string][] = [
  [/מגורים/, "מגורים"], [/מסחר|תעסוק|משרד|תעשי|מלאכה/, "מסחר ותעסוקה"], [/ציבור|חינוך|בריאות|דת/, "מבני ציבור"],
  [/שטח ציבורי פתוח|שצ"פ|פארק|יער|נוף|ספורט|חוף|טבע/, "שטחים פתוחים"], [/דרך|חני|מסיל|תחבור|שביל|מעבר/, "דרכים ותחבורה"],
];
const luGroup = (name: string) => LU_GROUPS.find(([r]) => r.test(name))?.[1] ?? "אחר";
function inRing(lat: number, lng: number, ring: number[][]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export async function landUseAround(lat: number, lng: number, radius = 250): Promise<LandUseData> {
  const p = new URLSearchParams({
    geometry: `${lng},${lat}`, geometryType: "esriGeometryPoint", inSR: "4326", distance: String(radius), units: "esriSRUnit_Meter",
    spatialRel: "esriSpatialRelIntersects", outFields: "mavat_code,mavat_name", where: "mavat_code<>995",
    returnGeometry: "true", outSR: "4326", maxAllowableOffset: "0.00003", f: "json",
  });
  const d = await fetchJson<{ features?: { attributes: Record<string, unknown>; geometry?: { rings?: number[][][] } }[]; error?: unknown }>(
    `${IPLAN}/xplan_background/MapServer/1/query?${p}`, { headers: UA, timeoutMs: 25_000 });
  const OVERLAY = /מגבל|הנחיות|קו בניין|תחום|רצועת|חזית|שימור|מסלול|אתר עתיקות|הוראות/;
  const feats = (d.features ?? []).filter((f) => f.geometry?.rings?.length && !OVERLAY.test(String(f.attributes.mavat_name ?? ""))).map((f) => {
    const ring = f.geometry!.rings![0];
    let a = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
    return { name: String(f.attributes.mavat_name ?? ""), rings: f.geometry!.rings!, area: Math.abs(a) };
  }).sort((a, b) => a.area - b.area); // הקטן ביותר המכיל — התוכנית המפורטת
  if (!feats.length) throw new Error("landuse: none");
  const dLat = 1 / 111_320, dLng = 1 / (111_320 * Math.cos((lat * Math.PI) / 180));
  const step = radius / 10, cells: LandUseData["cells"] = [], count = new Map<string, number>();
  for (let iy = -10; iy <= 10; iy++) for (let ix = -10; ix <= 10; ix++) {
    const dx = ix * step, dy = iy * step;
    if (dx * dx + dy * dy > radius * radius) continue;
    const pla = lat + dy * dLat, pln = lng + dx * dLng;
    const f = feats.find((x) => x.rings.some((r) => inRing(pla, pln, r)));
    if (!f) continue;
    const g = luGroup(f.name);
    cells.push({ lat: pla, lng: pln, group: g });
    count.set(g, (count.get(g) ?? 0) + 1);
  }
  const total = cells.length, all = [...Array(21)].reduce((s, _, iy) => s + [...Array(21)].filter((__, ix) => (ix - 10) ** 2 + (iy - 10) ** 2 <= 100).length, 0);
  if (total < 8) throw new Error("landuse: sparse");
  const home = feats.find((x) => x.rings.some((r) => inRing(lat, lng, r)));
  const slices = [...count].map(([group, n]) => ({ group, label: group, pct: Math.round((n / total) * 100) })).filter((s) => s.pct > 0).sort((a, b) => b.pct - a.pct);
  return { radius, slices, atHome: home?.name, cells, coverage: Math.round((total / all) * 100),
    source: ref("iplan-landuse", "מינהל התכנון · ייעודי קרקע מתוכניות מאושרות (xplan)", "https://www.iplan.gov.il") };
}

// ═════════ מינהל התכנון — קווי גז טבעי ודלק (תמ"א 37) ═════════
export interface PipeData { gasM?: number; fuelM?: number; source: SourceRef }
export async function pipelinesAround(lat: number, lng: number): Promise<PipeData> {
  const near = async (layer: number) => {
    const feats = await arcQuery("gaz_compilation", layer, lat, lng, 2000);
    const ds = feats.flatMap((f) => (f.geometry?.rings ?? f.geometry?.paths ?? []).map((r) => {
      const ring = r.map(([x, y]) => [y, x] as [number, number]);
      return f.geometry?.rings ? distToPolygonM(lat, lng, ring) : Math.min(...ring.map(([a, b]) => distM(lat, lng, a, b)));
    }));
    return ds.length ? Math.min(...ds) : undefined;
  };
  const [gasM, fuelM] = await Promise.all([near(2), near(3).catch(() => undefined)]);
  return { gasM, fuelM, source: ref("iplan-gas", "מינהל התכנון · תוואי הולכת גז טבעי ודלק (תמ\"א 37)", "https://www.iplan.gov.il") };
}
