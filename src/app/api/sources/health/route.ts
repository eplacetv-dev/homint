import { DATASETS, geocodeIL, IPLAN } from "@/lib/sources/live";

export const dynamic = "force-dynamic";

// בדיקת זמינות חיה לכל מקור: פנייה קלה, זמן תגובה ומה המקור מחזיק כרגע. נשמר בזיכרון ל-5 דקות.
type Health = { id: string; ok: boolean; ms: number; note: string };
let cached: { at: number; data: Health[] } | null = null;
const UA = { "User-Agent": "HOMINT-MVP/0.6 (source health check)" };

async function probe(id: string, fn: () => Promise<string>): Promise<Health> {
  const t0 = Date.now();
  try {
    const note = await Promise.race([fn(), new Promise<string>((_, rej) => setTimeout(() => rej(new Error("timeout")), 12_000))]);
    return { id, ok: true, ms: Date.now() - t0, note };
  } catch (e) {
    return { id, ok: false, ms: Date.now() - t0, note: (e as Error).message === "timeout" ? "לא ענה תוך 12 שניות" : "לא זמין כרגע" };
  }
}
const j = async (url: string, init?: RequestInit) => {
  const r = await fetch(url, { ...init, headers: { ...UA, ...(init?.headers ?? {}) }, cache: "no-store" });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
};
const rows = async (res: string, filters?: object) => {
  const u = `https://data.gov.il/api/3/action/datastore_search?resource_id=${res}&limit=0${filters ? `&filters=${encodeURIComponent(JSON.stringify(filters))}` : ""}`;
  const d = await j(u);
  return `${Number(d.result.total).toLocaleString("he-IL")} רשומות במאגר`;
};
const layer = async (svc: string, n: number) => { const d = await j(`${IPLAN}/${svc}/MapServer/${n}?f=json`); if (d.error) throw new Error("err"); return `שכבה פעילה: ${d.name}`; };

export async function GET() {
  if (cached && Date.now() - cached.at < 5 * 60_000) return Response.json({ checkedAt: new Date(cached.at).toISOString(), results: cached.data });
  const data = await Promise.all([
    probe("geo", async () => { const g = await geocodeIL("הרצל 1, תל אביב"); return `מאתר כתובות (${g.source.id === "govmap" ? "GovMap" : "OpenStreetMap"})`; }),
    probe("xplan", () => layer("Xplan", 1)),
    probe("ttl", () => layer("ttl_all_blue_lines", 0)),
    probe("shimour", () => layer("Shimour", 1)),
    probe("landuse", () => layer("xplan_background", 1)),
    probe("pipes", () => layer("gaz_compilation", 2)),
    probe("transit", () => rows(DATASETS.bus.id)),
    probe("edu", () => rows(DATASETS.edu.id)),
    probe("osm", async () => { const r = await fetch("https://overpass-api.de/api/status", { headers: UA, cache: "no-store" }); if (!r.ok) throw new Error("x"); return "שרת Overpass זמין"; }),
    probe("antennas", () => rows(DATASETS.antennas.id)),
    probe("fuel", () => rows(DATASETS.fuel.id)),
    probe("soil", () => rows("cbb2ed28-310d-4389-a1ec-64bb538fc090")),
    probe("air", async () => { const d = await j("https://air-quality-api.open-meteo.com/v1/air-quality?latitude=32.08&longitude=34.78&current=pm2_5"); return `PM2.5 עכשיו בתל אביב: ${d.current?.pm2_5 ?? "—"}`; }),
    probe("elevation", async () => { const u = "https://api.open-meteo.com/v1/elevation?latitude=31.778&longitude=35.235"; const d = await j(u).catch(() => j(u)); return `גובה ירושלים (העיר העתיקה): ${Math.round(d.elevation[0])} מ'`; }),
    probe("alert", async () => { const r = await fetch("https://raw.githubusercontent.com/eladnava/pikud-haoref-api/master/cities.json", { method: "HEAD", headers: UA, cache: "no-store" }); if (!r.ok) throw new Error("x"); return "רשימת אזורי ההתרעה זמינה"; }),
    probe("crime", () => rows("e311b6a1-be5a-4a82-8298-f3afbee07b6b").then((s) => s.replace("רשומות", "תיקים (2025)"))),
    probe("cbs", async () => { const d = await j("https://api.cbs.gov.il/index/data/price?id=40010&format=json&download=false&lang=he&PageSize=1"); const p = d.month?.[0]?.date?.[0]; return p ? `עדכון אחרון: ${p.monthDesc} ${p.year} (${p.percent > 0 ? "+" : ""}${p.percent}% בחודש)` : "ענה"; }),
  ]);
  cached = { at: Date.now(), data };
  return Response.json({ checkedAt: new Date().toISOString(), results: data });
}
