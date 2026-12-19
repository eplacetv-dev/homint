// תדריך חי: מקורות אמת בלבד. מה שלא נבדק — מסומן במפורש, לא מומצא.
import { pickExtra, type PropertyExtra } from "./types";
import { nis } from "./finance";
import { inspectionPlan, officialDocuments } from "./insights";
import { median } from "./scoring";
import {
  alertArea, antennasAround, conservationAt, educationAround, fuelAround, geocodeIL, nationalPlansAround, osmAround,
  plansAroundLive, transitAround, type Poi, type RawPlan,
} from "./sources/live";
import { airQuality, cityInfo, crimeAround, elevation, landUseAround, pipelinesAround, priceIndex, soilAround, WHO } from "./sources/extra";
import { sourceLabel } from "./source-catalog";
import { now } from "./sources/http";
import type { AreaScore, Comparable, Extras, Finding, ScanEvent, InspectionPlan, LayerId, MonthlyCosts, OfficialDoc, PlanItem, Purpose, SourceRef, Target } from "./types";

export interface CompInput { address?: string; date?: string; rooms?: number; areaSqm: number; floor?: number; price: number }

export interface LiveInput extends PropertyExtra {
  address: string; askingPrice?: number; areaSqm?: number; rooms?: number; floor?: number; totalFloors?: number; apartment?: string; entrance?: string; buildYear?: number;
  purpose?: Purpose; equity?: number; monthlyIncome?: number; parking?: boolean; elevator?: boolean; comps?: CompInput[];
}

export interface LiveParts {
  target: Target; findings: Finding[]; plans: PlanItem[]; comps: Comparable[]; monthly: MonthlyCosts;
  areaScores: AreaScore[]; inspection: InspectionPlan; documents: OfficialDoc[]; notChecked: string[];
  confidence: Partial<Record<LayerId, "high" | "medium" | "low" | "none">>; scoreBoost: Partial<Record<LayerId, number>>;
  precision: "address" | "street" | "area"; geoSource: SourceRef; pois: Poi[];
  extras: Extras; scanLog: ScanEvent[]; extraSources: SourceRef[];
}

const model = (): SourceRef => ({ id: "homint-model", name: "הומינט · ניתוח לפי כללים מקצועיים", retrievedAt: now() });
const km = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} ק"מ` : `${m} מ'`);
const YEAR = new Date().getFullYear();

export type ScanCallback = (e: ScanEvent) => void;

export async function collectLive(input: LiveInput, onEvent?: ScanCallback): Promise<LiveParts> {
  const log: ScanEvent[] = [];
  const emit = (e: ScanEvent) => { log.push(e); try { onEvent?.(e); } catch { /* לקוח התנתק */ } };
  /** מריץ מקור, מודד זמן ומדווח לסריקה החיה. כישלון → null (המקור מסומן "לא נבדק"). */
  const track = async <T,>(id: string, p: Promise<T | null>, describe: (v: T) => { summary: string; points?: { lat: number; lng: number }[] }): Promise<T | null> => {
    const t0 = Date.now();
    try {
      const v = await p;
      if (v == null) throw new Error("no data");
      const d = describe(v);
      emit({ id, label: sourceLabel(id), ok: true, ms: Date.now() - t0, summary: d.summary, points: d.points?.slice(0, 40) });
      return v;
    } catch (e) {
      console.warn(`[source ${id}]`, (e as Error).message);
      emit({ id, label: sourceLabel(id), ok: false, ms: Date.now() - t0, summary: "לא הגיב — מסומן \"לא נבדק\"" });
      return null;
    }
  };
  const pts = (l?: { lat: number; lng: number }[]) => (l ?? []).filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lng)).map(({ lat, lng }) => ({ lat, lng }));

  const t0 = Date.now();
  const g = await geocodeIL(input.address);
  const { lat, lng } = g;
  emit({ id: "geo", label: sourceLabel("geo"), ok: true, ms: Date.now() - t0, summary: g.normalizedAddress, at: { lat, lng } });

  const city = g.city ? cityInfo(g.city).catch(() => null) : Promise.resolve(null);
  const [transit, edu, ant, fuel, alert, xplan, national, cons, osm, soil, air, elev, landUse, pipes, cbs, crime] = await Promise.all([
    track("transit", transitAround(lat, lng), (v) => ({ summary: `${v.busStops400} תחנות אוטובוס עד 400 מ'${v.rail ? ` · רכבת ${km(v.rail.d)}` : ""}`, points: pts(v.points) })),
    track("edu", educationAround(lat, lng), (v) => ({ summary: `${v.schools.filter((s) => s.d <= 800).length} בתי ספר · ${v.kindergartens} גנים`, points: pts(v.points) })),
    track("antennas", antennasAround(lat, lng), (v) => ({ summary: v.within100.length ? `אנטנה במרחק ${v.within100[0].d} מ'` : `${v.within250} מתקנים ב-250 מ', אף אחד ב-100 מ'`, points: pts(v.points) })),
    track("fuel", fuelAround(lat, lng), (v) => ({ summary: v.nearest ? `התחנה הקרובה: ${km(v.nearest.d)}` : "אין תחנה בקילומטר", points: pts(v.points) })),
    track("alert", alertArea(lat, lng), (v) => ({ summary: `${v.countdownSec} שניות · ${v.name}` })),
    track("xplan", plansAroundLive(lat, lng), (v) => ({ summary: `${v.plans.length} תוכניות רלוונטיות ב-500 מ'`, points: v.plans.flatMap((p) => p.polygon?.length ? [{ lat: p.polygon.reduce((a, x) => a + x[0], 0) / p.polygon.length, lng: p.polygon.reduce((a, x) => a + x[1], 0) / p.polygon.length }] : []) })),
    track("ttl", nationalPlansAround(lat, lng), (v) => ({ summary: v.plans.length ? `${v.plans.length} תוכניות תשתית ב-1.5 ק"מ` : "אין תת\"ל ב-1.5 ק\"מ" })),
    track("shimour", conservationAt(lat, lng), (v) => ({ summary: v.hit ? "הבניין מסומן לשימור" : "לא מסומן לשימור" })),
    track("osm", osmAround(lat, lng), (v) => ({ summary: `${v.parks} פארקים · ${v.clinics} מרפאות · ${v.shelters} מקלטים`, points: pts(v.points) })),
    track("soil", soilAround(lat, lng), (v) => ({ summary: v.sites.length === 1 ? `אתר חשוד אחד, ${v.sites[0].d} מ'` : v.sites.length ? `${v.sites.length} אתרים חשודים ב-500 מ'` : "אין אתר חשוד ב-500 מ'", points: pts(v.sites) })),
    track("air", airQuality(lat, lng), (v) => ({ summary: `PM2.5 ממוצע ${v.pm25} (סף WHO ${WHO.pm25})` })),
    track("elevation", elevation(lat, lng), (v) => ({ summary: `${v.m} מ' מעל פני הים` })),
    track("landuse", landUseAround(lat, lng), (v) => ({ summary: `${v.slices[0]?.label ?? "—"} ${v.slices[0]?.pct ?? 0}% מהסביבה` })),
    track("pipes", pipelinesAround(lat, lng), (v) => ({ summary: v.gasM != null ? `קו גז טבעי במרחק ${km(v.gasM)}` : "אין קו גז ב-2 ק\"מ" })),
    track("cbs", city.then((c) => priceIndex(c?.nafa)), (v) => ({ summary: `${v.yoy > 0 ? "+" : ""}${v.yoy}% בשנה · ${v.region}` })),
    track("crime", city.then((c) => (c ? crimeAround(c, g.neighborhood) : null)), (v) => ({ summary: `${v.total.toLocaleString("he-IL")} תיקים ב${v.city} ב-${v.year}` })),
  ]);

  const target: Target = {
    input: input.address, normalizedAddress: g.normalizedAddress, city: g.city, neighborhood: g.neighborhood, lat, lng,
    askingPrice: input.askingPrice, areaSqm: input.areaSqm, rooms: input.rooms, floor: input.floor, totalFloors: input.totalFloors, apartment: input.apartment, entrance: input.entrance,
    buildYear: input.buildYear, elevator: input.elevator, parking: input.parking, purpose: input.purpose ?? "residence",
    equity: input.equity, monthlyIncome: input.monthlyIncome, ...pickExtra(input),
  };
  const F: Finding[] = [];
  const add = (f: Finding) => F.push(f);
  const notChecked: string[] = [];
  const age = target.buildYear ? YEAR - target.buildYear : undefined;

  // ───── תכנון ובנייה ─────
  const plans: PlanItem[] = [];
  let insideRenewal: RawPlan | undefined;
  if (xplan) {
    const local = xplan.plans.filter((p) => p.areaDunam <= 200);
    const citywide = xplan.plans.filter((p) => p.areaDunam > 200);
    for (const p of local) plans.push(toPlanItem(p, xplan.source));
    insideRenewal = local.find((p) => p.distanceM <= 15 && kindOf(p) === "urban-renewal");
    if (insideRenewal) {
      add({ code: "PLN-01", layer: "planning", severity: "positive", title: "הנכס בתחום תוכנית התחדשות עירונית",
        detail: `${insideRenewal.name} (${insideRenewal.number}) — סטטוס: ${insideRenewal.shortStatus}.${insideRenewal.unitsAdded ? ` תוספת של כ-${insideRenewal.unitsAdded} יח"ד.` : ""}`,
        action: "בקשו מהמוכר את הסכם היזם (אם נחתם), ובדקו במבא\"ת את שלב התוכנית. פוטנציאל השבחה — לא ודאות.",
        sellerQuestion: "האם נחתם הסכם עם יזם להתחדשות עירונית? אפשר לקבל עותק?", source: xplan.source, geo: { lat, lng } });
      add({ code: "PLN-02", layer: "planning", severity: "watch", title: "חשיפה אפשרית להיטל השבחה",
        detail: "כשתוכנית משביחה את הנכס, הוועדה המקומית גובה היטל השבחה (עד 50% מעליית השווי) במכירה או במימוש. בהתחדשות עירונית יש לרוב פטור — אבל צריך לוודא.",
        action: "עורך הדין חייב להכניס להסכם סעיף מפורש: היטל השבחה בגין תוכניות שאושרו לפני החתימה — על המוכר.", source: model() });
    }
    const nearbyBuild = local.filter((p) => p !== insideRenewal && p.distanceM <= 150 && ["urban-renewal", "tower"].includes(kindOf(p)) && inProgress(p));
    if (nearbyBuild.length) {
      const top = nearbyBuild[0];
      add({ code: "PLN-03", layer: "planning", severity: "watch", title: `בנייה צפויה ${top.distanceM <= 40 ? "בצמוד לבניין" : `במרחק ${top.distanceM} מ'`}`,
        detail: nearbyBuild.slice(0, 3).map((p) => `${p.name} — ${p.shortStatus}${p.unitsAdded ? `, +${p.unitsAdded} יח"ד` : ""}`).join(" · "),
        action: "שנים של רעש ואבק בזמן הבנייה, ובסופה צפיפות גבוהה יותר — אבל גם התחדשות של הרחוב. בדקו את התשריט במבא\"ת: מה הגובה והאם זה מול החלונות.",
        sellerQuestion: "אתם מכירים את התוכנית לבנייה בבניין/במגרש הסמוך? מתי צפויה להתחיל?", source: xplan.source });
    }
    const road = local.find((p) => p.distanceM <= 150 && kindOf(p) === "road" && inProgress(p));
    if (road) add({ code: "PLN-04", layer: "planning", severity: "watch", title: `תוכנית דרך בהליך ${road.distanceM ? `במרחק ${road.distanceM} מ'` : "בתחום הנכס"}`,
      detail: `${road.name} — ${road.shortStatus}.`, action: "בדקו בתשריט אם מדובר בהרחבת כביש מול הבניין (רעש) או בשיפור תחבורתי.", source: xplan.source });
    const pub = local.find((p) => p.distanceM <= 300 && kindOf(p) === "public");
    if (pub) add({ code: "PLN-05", layer: "planning", severity: "info", title: "תוכנית למבני ציבור בסביבה",
      detail: `${pub.name} (${km(pub.distanceM)}) — ${pub.shortStatus}. מבני ציבור (גנים, בתי ספר, מתנ"סים) משפרים שירותים, אבל גם מביאים תנועה.`, source: xplan.source });
    if (!nearbyBuild.length && !insideRenewal && !road)
      add({ code: "PLN-00", layer: "planning", severity: "ok", title: "אין תוכניות בנייה בהליך בצמוד לבניין",
        detail: `נבדקו ${xplan.plans.length} תוכניות ברדיוס 500 מ'.`, source: xplan.source });
    if (citywide.length)
      add({ code: "PLN-09", layer: "planning", severity: "info", title: `${citywide.length} תוכניות רחבות (כלל-עירוניות/ארציות) חלות על האזור`,
        detail: citywide.slice(0, 4).map((p) => `${p.name} (${p.shortStatus})`).join(" · "), source: xplan.source });
  } else notChecked.push("תוכניות בנייה (מינהל התכנון לא הגיב — נסו לרענן)");

  let transitPlanned: { name: string; d: number; subject: string } | undefined;
  if (national) {
    const t = national.plans.find((p) => /מטרו|רכבת|קל"?ה|רק"?ל|תחבורה ציבורית/.test(p.subject + p.remark) && p.distanceM <= 800);
    if (t) {
      transitPlanned = { name: t.remark || t.name, d: t.distanceM, subject: t.subject };
      add({ code: "PLN-06", layer: "planning", severity: "positive", title: `${t.subject || "תשתית תחבורה"} מתוכנן במרחק ${km(t.distanceM)}`,
        detail: `${t.remark || t.name} — ${t.status}. תחנה במרחק הליכה מעלה ערך לאורך זמן; בזמן העבודות — הפרעות.`, source: national.source });
      plans.push({ id: t.name, name: t.remark || t.name, status: `תת"ל ${t.status}`, distanceM: t.distanceM, impact: "positive", kind: "transit", polygon: t.polygon,
        meaning: "תשתית תחבורה ציבורית ארצית. משפרת נגישות ושווי לאורך זמן; שנות עבודות בדרך.", eta: /מאושרת/.test(t.status) ? "מאושרת — ביצוע בשלבים" : "בתכנון", source: national.source });
    }
  }
  if (national) for (const n of national.plans.filter((x) => x.distanceM <= 800 && x.polygon?.length).slice(0, 6)) {
    if (plans.some((p) => p.id === n.name)) continue;
    const transit = /מטרו|רכבת|קל"?ה|רק"?ל|תחבורה ציבורית/.test(n.subject + n.remark);
    plans.push({ id: n.name, name: n.remark || n.subject || n.name, status: `תת"ל ${n.status}`, distanceM: n.distanceM, impact: transit ? "positive" : "mixed",
      kind: transit ? "transit" : /כביש|דרך|מחלף/.test(n.subject + n.remark) ? "road" : "other", polygon: n.polygon,
      meaning: `תוכנית תשתית לאומית: ${n.subject || "תשתית"}. ${transit ? "משפרת נגישות לאורך זמן; שנות עבודות בדרך." : "תשתית ארצית — בדקו את התוואי המדויק מול הבית."}`,
      eta: /מאושרת/.test(n.status) ? "מאושרת — ביצוע בשלבים" : "בתכנון", source: national.source });
  }
  if (cons?.hit) add({ code: "PLN-07", layer: "planning", severity: "warning", title: "המבנה מסומן לשימור",
    detail: `${cons.name}${cons.plan ? ` (תוכנית ${cons.plan})` : ""}. שימור מגביל שינויים בחזית ובמבנה ולעיתים מונע תמ"א 38/הריסה ובנייה — ומנגד מקנה לעיתים זכויות והטבות מס.`,
    action: "בקשו מידע תכנוני מהוועדה המקומית: הוראות השימור, מה מותר לשפץ ואילו זכויות קיימות.", source: cons.source });

  // ───── סביבה ובריאות ─────
  if (ant) {
    if (ant.within100.length) {
      const a = ant.within100[0];
      add({ code: "ENV-01", layer: "environment", severity: a.d <= 40 ? "warning" : "watch", title: `אנטנה סלולרית במרחק ${a.d} מ'`,
        detail: `${a.company} · ${a.type} · ${a.address}.${a.pctOfLimit ? ` מדידת הקרינה הרשמית: ${a.pctOfLimit}% מסף הבריאות (ככל שהאחוז נמוך — טוב יותר).` : ""}${ant.within100.length > 1 ? ` סה"כ ${ant.within100.length} מתקנים חיצוניים ב-100 מ'.` : ""}`,
        action: "האנטנה פועלת בהיתר וקרינתה נמדדת. אם זה מטריד אתכם — אפשר להזמין מדידת קרינה פרטית בדירה (כמה מאות ₪).", source: ant.source });
    } else add({ code: "ENV-01", layer: "environment", severity: "ok", title: "אין אנטנה סלולרית חיצונית ב-100 מ'",
      detail: `${ant.within250} מתקנים ברדיוס 250 מ'.`, source: ant.source });
  } else notChecked.push("אנטנות סלולריות");
  if (fuel) {
    if (fuel.within150) add({ code: "ENV-02", layer: "environment", severity: "watch", title: `תחנת דלק במרחק ${fuel.nearest!.d} מ'`,
      detail: `${fuel.nearest!.name}. תחנת דלק קרובה — ריח, תנועה ופליטות בנזן.`, source: fuel.source });
    else add({ code: "ENV-02", layer: "environment", severity: "ok", title: "אין תחנת דלק ב-150 מ'",
      detail: fuel.nearest ? `הקרובה: ${fuel.nearest.name}, ${km(fuel.nearest.d)}.` : "אין תחנה בקילומטר.", source: fuel.source });
  } else notChecked.push("תחנות דלק");
  if (target.buildYear) {
    if (target.buildYear < 1980) add({ code: "ENV-03", layer: "environment", severity: "watch", title: `נבנה ב-${target.buildYear} — לפני תקן רעידות אדמה (ת"י 413)`,
      detail: "בניינים מלפני 1980 לא תוכננו לפי תקן רעידות אדמה. זה המצב ברוב הבניינים הוותיקים בישראל — וגם הבסיס לתמ\"א 38.",
      action: "בבדק הבית בקשו הערכה של מצב השלד (סדקים, עמודים בקומת עמודים). בדקו אם יש התקדמות לחיזוק/התחדשות.", source: model() });
    else if (target.buildYear >= 1995) add({ code: "ENV-03", layer: "environment", severity: "ok", title: "נבנה לפי תקן רעידות אדמה", detail: `שנת בנייה ${target.buildYear}.`, source: model() });
  }
  if (osm) {
    if (osm.powerLineM != null && osm.powerLineM <= 100) add({ code: "ENV-04", layer: "environment", severity: "watch", title: `קו חשמל עילי במרחק ${osm.powerLineM} מ'`,
      detail: "קרינה מגנטית מקווי מתח תלויה בעומס ובמרחק. אפשר לבקש מדידה.", source: osm.source });
    if (osm.mainRoadM != null && osm.mainRoadM <= 40) add({ code: "ENV-05", layer: "environment", severity: "watch", title: `צמוד לעורק תנועה ראשי${osm.mainRoadName ? ` (${osm.mainRoadName})` : ""}`,
      detail: `${osm.mainRoadM} מ' מכביש ראשי — רעש וזיהום אוויר, בעיקר בחדרים שפונים לכביש.`, action: "בקרו בשעות העומס ובלילה. שאלו לאיזה כיוון פונים חדרי השינה ומה סוג החלונות.", source: osm.source });
    if (osm.railLineM != null && osm.railLineM <= 120) add({ code: "ENV-06", layer: "environment", severity: "watch", title: `מסילת רכבת במרחק ${osm.railLineM} מ'`, detail: "רעש ורעידות ממעבר רכבות.", source: osm.source });
  }

  // ───── ביטחון ומיגון ─────
  if (alert) add({ code: "SEC-01", layer: "security", severity: alert.countdownSec <= 15 ? "watch" : "info",
    title: alert.countdownSec === 0 ? "אזור עם התרעה מיידית" : `זמן התגוננות: ${alert.countdownSec} שניות`,
    detail: `אזור התרעה: ${alert.name} (${alert.zone}).${alert.countdownSec <= 30 ? " זמן קצר — ממ\"ד בדירה או מרחב מוגן קרוב מאוד הם קריטיים." : ""}`, source: alert.source });
  else notChecked.push("זמן התגוננות (פיקוד העורף)");
  const userSrc = (): SourceRef => ({ id: "user-input", name: "פרטים שהזנתם (לא אומת)", retrievedAt: now() });
  if (target.mamad === true) add({ code: "SEC-02", layer: "security", severity: "ok", title: "ממ\"ד בדירה (לפי מה שסימנתם)", detail: "לא אומת מול היתר הבנייה. ודאו בסיור שהדלת והחלון תקינים ושהחדר לא שונה.", source: userSrc() });
  else if (target.mamad === false) add({ code: "SEC-02", layer: "security", severity: "warning", title: "אין ממ\"ד בדירה (לפי מה שסימנתם)",
    detail: "המיגון יהיה מקלט בניין או ציבורי, או ממ\"ק.",
    action: alert ? `זמן ההתגוננות כאן ${alert.countdownSec} שניות. בדקו בסיור איפה המקלט וכמה זמן ההליכה אליו.` : "בדקו בסיור איפה המקלט וכמה זמן ההליכה אליו.",
    costImpact: { low: 120_000, high: 250_000, label: "הוספת ממ\"ד פרטי (אם בכלל אפשרי)" }, sellerQuestion: "איפה המקלט הקרוב, ומה מצבו?", source: userSrc() });
  else if (target.buildYear) {
    if (target.buildYear >= 1993) add({ code: "SEC-02", layer: "security", severity: "ok", title: "ממ\"ד בדירה (סביר)", detail: `בבניין משנת ${target.buildYear} — ממ"ד חובה מאז 1992. ודאו בסיור.`, source: model() });
    else add({ code: "SEC-02", layer: "security", severity: "warning", title: "כנראה אין ממ\"ד בדירה",
      detail: `הבניין (${target.buildYear}) נבנה לפני חובת הממ"ד (1992). המיגון יהיה מקלט בניין/ציבורי או ממ"ק.`,
      action: alert ? `זמן ההתגוננות כאן ${alert.countdownSec} שניות. בדקו בסיור: איפה המקלט, כמה זמן ההליכה אליו, ומה מצבו.` : "בדקו בסיור איפה המקלט וכמה זמן ההליכה אליו.",
      costImpact: { low: 120_000, high: 250_000, label: "הוספת ממ\"ד פרטי (אם בכלל אפשרי)" },
      sellerQuestion: "איפה המקלט הקרוב, ומה מצבו?", source: model() });
  } else notChecked.push("ממ\"ד (הזינו שנת בנייה)");
  if (osm && osm.shelters) add({ code: "SEC-03", layer: "security", severity: "info", title: `${osm.shelters} מקלטים/מרחבים מוגנים מסומנים ב-400 מ'`,
    detail: osm.nearestShelterM != null ? `הקרוב: ${osm.nearestShelterM} מ' (לפי OpenStreetMap — לא רשימה רשמית מלאה; ודאו באפליקציית העירייה).` : "", source: osm.source });

  // ───── חיים בשכונה ─────
  let elem = 0;
  if (edu) {
    const el = edu.schools.filter((s) => /יסודי/.test(s.stage) && s.d <= 800);
    const hs = edu.schools.filter((s) => /עליונה|חט"ב/.test(s.stage) && s.d <= 1200);
    elem = el.length;
    add({ code: "NBH-01", layer: "neighborhood", severity: el.length >= 2 ? "positive" : el.length ? "info" : "watch",
      title: el.length ? `${el.length} בתי ספר יסודיים עד 800 מ'` : "אין בית ספר יסודי במרחק הליכה",
      detail: [el.slice(0, 4).map((s) => `${s.name} (${s.sector}, ${s.d} מ')`).join(" · "), hs.length ? `על-יסודי: ${hs.slice(0, 3).map((s) => `${s.name} (${km(s.d)})`).join(" · ")}` : ""].filter(Boolean).join(". "),
      action: "השיבוץ לבית הספר נקבע לפי אזור הרישום של העירייה — לא לפי המרחק. בדקו באתר העירייה לאיזה בית ספר הכתובת משובצת.", source: edu.source });
    add({ code: "NBH-02", layer: "neighborhood", severity: edu.kindergartens >= 4 ? "positive" : "info", title: `${edu.kindergartens} גני ילדים ו-${edu.daycare} מעונות עד 600 מ'`,
      detail: "גנים עירוניים ומוכרים בפיקוח משרד החינוך.", source: edu.source });
  } else notChecked.push("מוסדות חינוך");
  if (transit) {
    add({ code: "NBH-03", layer: "neighborhood", severity: transit.busStops400 >= 6 ? "positive" : transit.busStops400 ? "info" : "watch",
      title: `${transit.busStops400} תחנות אוטובוס עד 400 מ'`, detail: `${transit.busStops800} תחנות עד 800 מ'.${transit.nearestBusM != null ? ` הקרובה: ${transit.nearestBusM} מ'.` : ""}`, source: transit.source });
    const best = [transit.lightRail && { ...transit.lightRail, kind: "רכבת קלה" }, transit.rail && { ...transit.rail, kind: "רכבת ישראל" }].filter(Boolean).sort((a, b) => a!.d - b!.d)[0];
    if (best) add({ code: "NBH-04", layer: "neighborhood", severity: best.d <= 1000 ? "positive" : "info", title: `${best.kind} במרחק ${km(best.d)}`, detail: best.name, source: transit.source });
  } else notChecked.push("תחבורה ציבורית");
  if (osm) add({ code: "NBH-05", layer: "neighborhood", severity: osm.parks && osm.supermarkets ? "positive" : "info",
    title: `שירותים במרחק הליכה: ${osm.parks} פארקים, ${osm.supermarkets} סופרמרקטים, ${osm.pharmacies} בתי מרקחת`,
    detail: `${osm.clinics} מרפאות ושירותי בריאות עד 800 מ'.${osm.nearestParkM != null ? ` הגינה הקרובה: ${osm.nearestParkM} מ'.` : ""}`, source: osm.source });
  else notChecked.push("שירותים בסביבה: פארקים, מרפאות, סופר (OpenStreetMap לא זמין כרגע)");
  if (target.parking === false) add({ code: "NBH-06", layer: "neighborhood", severity: "watch", title: "אין חניה צמודה", detail: "משפיע על נוחות ועל שווי בעת מכירה.", costImpact: { low: 150_000, high: 250_000, label: "שווי חניה חסרה" }, source: model() });

  // ───── משפטי ─────
  add({ code: "LEG-00", layer: "legal", severity: "info", title: "רישום ובעלות: נדרש נסח טאבו",
    detail: "בעלות, משכנתאות, עיקולים, הערות אזהרה וחכירה אינם זמינים במאגר פתוח — הם מופיעים רק בנסח הרשמי.",
    action: "הזמינו נסח טאבו (כ-20 ₪, מקוון) ותנו לעורך הדין לבדוק לפני כל התחייבות. רשימת המסמכים המלאה — בהמשך התדריך.", source: model() });
  notChecked.push("רישום משפטי: בעלות, שעבודים, עיקולים (דורש נסח טאבו)");

  // ───── מחיר ─────
  const geoRef = g.source;
  const comps = (input.comps ?? []).filter((c) => c.price > 50_000 && c.areaSqm > 15 && c.areaSqm < 1000).map((c): Comparable => {
    const pp = c.price / c.areaSqm;
    const floorAdj = target.floor != null && c.floor != null ? 1 + 0.01 * Math.max(-4, Math.min(4, target.floor - c.floor)) : 1;
    return { address: c.address || "—", date: c.date || "", rooms: c.rooms ?? 0, areaSqm: c.areaSqm, floor: c.floor, price: c.price, adjPpsqm: Math.round(pp * floorAdj),
      source: { id: "nadlan-user", name: "רשות המסים · nadlan.gov.il (הוזן ע\"י המשתמש)", url: "https://www.nadlan.gov.il", retrievedAt: now() } };
  });
  if (!comps.length) notChecked.push("שווי ועסקאות השוואה — הוסיפו עסקאות מ-nadlan.gov.il בתדריך");

  // ───── השקעה ─────
  let inv = 0;
  if (insideRenewal) inv += 10;
  if (transitPlanned) inv += 8;
  if (cons?.hit) inv -= 4;
  if (transitPlanned || insideRenewal) add({ code: "INV-04", layer: "investment", severity: "positive", title: "מנועי השבחה מתוכננים",
    detail: [insideRenewal && "התחדשות עירונית בתחום הבניין", transitPlanned && `${transitPlanned.subject} במרחק ${km(transitPlanned.d)}`].filter(Boolean).join(" · ") + ". השבחה מתממשת בדרך כלל לאורך שנים.", source: model() });
  else add({ code: "INV-04", layer: "investment", severity: "info", title: "לא אותרו מנועי השבחה תכנוניים חריגים", detail: "אין התחדשות בתחום הבניין ואין קו מטרו/רק\"ל בהליך במרחק הליכה.", source: model() });

  // ───── מקורות ציבוריים נוספים ─────
  const extras: Extras = {};
  const extraSources: SourceRef[] = [];
  if (landUse) {
    extras.landUse = { radius: landUse.radius, slices: landUse.slices, atHome: landUse.atHome, coverage: landUse.coverage, cells: landUse.cells };
    add({ code: "PLN-10", layer: "planning", severity: "info", title: `סביב הבית (${landUse.radius} מ'): ${landUse.slices.slice(0, 3).map((x) => `${x.label} ${x.pct}%`).join(", ")}`,
      detail: `${landUse.atHome ? `הייעוד של המגרש עצמו בתוכנית המאושרת: "${landUse.atHome}". ` : ""}החישוב מדגימת רשת של נקודות סביב הנכס מול ייעודי הקרקע בתוכניות המאושרות (כיסוי המאגר כאן: ${landUse.coverage}% מהשטח).`,
      action: "ייעוד \"מבני ציבור\" או \"דרך מוצעת\" ליד הבית אומר שבעתיד ייבנה שם משהו. בדקו בתשריט מה בדיוק.", source: landUse.source });
  } else notChecked.push("ייעודי קרקע סביב הבית");
  if (pipes) {
    extras.pipes = { gasM: pipes.gasM, fuelM: pipes.fuelM };
    if (pipes.gasM != null && pipes.gasM <= 200) add({ code: "ENV-07", layer: "environment", severity: "watch", title: `תוואי קו גז טבעי במרחק ${pipes.gasM} מ'`,
      detail: "קווי הולכת גז טבעי מוגדרים בתמ\"א 37 עם רצועות מגבלה. הקו עצמו בטוח ומפוקח, אבל יש מגבלות בנייה ועבודות לאורכו.",
      action: "אם הקו עובר בצמוד למגרש — בקשו מידע תכנוני מהוועדה על מגבלות הבנייה.", source: pipes.source });
    else add({ code: "ENV-07", layer: "environment", severity: "ok", title: pipes.gasM != null ? `קו הגז הטבעי הקרוב: ${km(pipes.gasM)}` : "אין קו גז טבעי ב-2 ק\"מ",
      detail: "לפי שכבת תמ\"א 37 של מינהל התכנון.", source: pipes.source });
  }
  if (soil) {
    extras.soil = { sites: soil.sites.slice(0, 12) };
    const close = soil.sites.filter((x) => x.d <= 150);
    add({ code: "ENV-08", layer: "environment", severity: close.length ? "watch" : soil.sites.length ? "info" : "ok",
      title: soil.sites.length === 1 ? `אתר אחד חשוד כמזוהם קרקע, ${soil.sites[0].d} מ' מהבית` : soil.sites.length ? `${soil.sites.length} אתרים חשודים כמזוהמי קרקע ב-500 מ'` : "אין אתר חשוד כמזוהם קרקע ב-500 מ'",
      detail: soil.sites.length ? soil.sites.slice(0, 3).map((x) => `${x.address || "ללא כתובת"} (${x.type || "פעילות"}, ${x.d} מ'${x.status ? `, ${x.status}` : ""})`).join(" · ") + ". רוב האתרים הם תחנות דלק ומוסכים ותיקים בבדיקה — לא בהכרח זיהום." : "לפי מאגר המשרד להגנת הסביבה.",
      action: close.length ? "שאלו בוועדה/במשרד להגנת הסביבה מה מצב החקירה באתר הקרוב, במיוחד אם מתוכננת בו בנייה." : undefined, source: soil.source });
    extraSources.push(soil.source);
  } else notChecked.push("זיהום קרקע");
  if (air) {
    extras.air = { pm25: air.pm25, pm10: air.pm10, no2: air.no2, o3: air.o3, days: air.days };
    const over = [air.pm25 > WHO.pm25 && "PM2.5", air.pm10 > WHO.pm10 && "PM10", air.no2 > WHO.no2 && "NO₂"].filter(Boolean);
    add({ code: "ENV-09", layer: "environment", severity: over.length ? "watch" : "ok",
      title: over.length ? `איכות אוויר: ${over.join(", ")} מעל הנחיית WHO (ממוצע 30 יום)` : "איכות אוויר בטווח הנחיות WHO (ממוצע 30 יום)",
      detail: `PM2.5 ${air.pm25} · PM10 ${air.pm10} · NO₂ ${air.no2} · אוזון ${air.o3} µg/m³. מודל אזורי (רזולוציה של כמה ק"מ) — לא מדידה ברחוב.`,
      action: over.length ? "חלקיקים ו-NO₂ גבוהים לרוב ליד צירי תנועה ותעשייה. אם יש ילדים או אסתמה — בדקו את תחנת הניטור הקרובה באתר המשרד להגנת הסביבה." : undefined, source: air.source });
  } else notChecked.push("איכות אוויר");
  if (elev) {
    extras.elevationM = elev.m;
    if (elev.m < 5) add({ code: "ENV-10", layer: "environment", severity: "watch", title: `גובה נמוך: ${elev.m} מ' מעל פני הים`,
      detail: "שטח נמוך וקרוב לים או לנחל חשוף יותר להצפות בחורף ולעליית מפלס הים בעתיד.", action: "שאלו את השכנים על הצפות בחורף ובדקו את מצב הניקוז והחניון התת-קרקעי.", source: elev.source });
    extraSources.push(elev.source);
  }
  if (crime) {
    extras.crime = { city: crime.city, year: crime.year, total: crime.total, byYear: crime.byYear, groups: crime.groups.slice(0, 12), area: crime.area, areas: crime.areas };
    const first = crime.byYear[0], last = crime.byYear[crime.byYear.length - 1];
    const trend = first && last && first.n ? Math.round((last.n / first.n - 1) * 100) : 0;
    const a = crime.area;
    add({ code: "SEC-04", layer: "security", severity: a ? (a.rankPct >= 80 ? "watch" : a.rankPct <= 40 ? "positive" : "info") : "info",
      title: a ? `פשיעה בשכונה: ${a.rankPct >= 80 ? "מהגבוהות בעיר" : a.rankPct <= 40 ? "מתחת לחציון העירוני" : "סביב החציון העירוני"}` : `פשיעה ב${crime.city}: ${crime.total.toLocaleString("he-IL")} תיקים ב-${crime.year}`,
      detail: `${a ? `באזורים הסטטיסטיים של השכונה נפתחו בממוצע ${a.perArea} תיקים לאזור ב-${crime.year}, לעומת חציון של ${a.cityMedianPerArea} בעיר (${a.names.slice(0, 2).join(", ")}). ` : ""}בכל העיר: ${crime.total.toLocaleString("he-IL")} תיקים, ${trend <= 0 ? `ירידה של ${-trend}%` : `עלייה של ${trend}%`} מאז ${first?.year}. הסוג הנפוץ: ${crime.groups[0]?.label ?? "—"}.`,
      action: a && a.rankPct >= 80 ? "בקרו ברחוב בשעות הערב ודברו עם שכנים. אזור סטטיסטי עם מוקד מסחרי או בילוי מייצר יותר תיקים — זה לא תמיד אומר שכונה מסוכנת למגורים." : undefined, source: crime.source });
  } else notChecked.push("נתוני פשיעה (משטרת ישראל)");
  if (cbs) {
    extras.priceIndex = { region: cbs.region, series: cbs.series.slice(-72), national: cbs.national.slice(-72), yoy: cbs.yoy, fiveY: cbs.fiveY, nationalYoy: cbs.nationalYoy, latest: cbs.latest };
    add({ code: "INV-05", layer: "investment", severity: "info", title: `מחירי הדירות ב${cbs.region}: ${cbs.yoy > 0 ? "+" : ""}${cbs.yoy}% בשנה האחרונה`,
      detail: `${cbs.fiveY != null ? `ב-5 שנים: ${cbs.fiveY > 0 ? "+" : ""}${cbs.fiveY}%. ` : ""}בכל הארץ: ${cbs.nationalYoy > 0 ? "+" : ""}${cbs.nationalYoy}% בשנה. נכון ל-${cbs.latest.split("-").reverse().join("/")}.`,
      action: cbs.yoy < 0 ? "שוק יורד מחזק את כוח המיקוח של הקונה — השתמשו בזה במשא ומתן." : "שוק עולה מקצר את זמן ההחלטה — אבל לא מצדיק לוותר על בדיקות.", source: cbs.source });
  } else notChecked.push("מדד מחירי הדירות (הלמ\"ס)");

  // ───── ציוני סביבה ─────
  const clamp = (n: number) => Math.max(0, Math.min(10, Math.round(n * 10) / 10));
  const scores: AreaScore[] = [];
  if (edu) scores.push({ key: "education", label: "חינוך", icon: "🎓", score: clamp(3 + elem * 1.4 + Math.min(edu.kindergartens, 10) * 0.3),
    highlights: [`${elem} יסודיים עד 800 מ'`, `${edu.kindergartens} גנים עד 600 מ'`], source: "משרד החינוך" });
  if (transit) {
    const railBonus = transit.lightRail && transit.lightRail.d <= 800 ? 2 : transit.rail && transit.rail.d <= 1500 ? 1.5 : transit.rail && transit.rail.d <= 3000 ? 0.6 : 0;
    scores.push({ key: "transit", label: "תחבורה", icon: "🚌", score: clamp(2 + Math.min(transit.busStops400, 12) * 0.45 + railBonus + (transitPlanned ? 1 : 0)),
      highlights: [`${transit.busStops400} תחנות עד 400 מ'`, transit.lightRail ? `רק"ל ${km(transit.lightRail.d)}` : transit.rail ? `רכבת ${km(transit.rail.d)}` : "", transitPlanned ? `${transitPlanned.subject} מתוכנן` : ""].filter(Boolean), source: "משרד התחבורה, מינהל התכנון" });
  }
  if (osm) scores.push({ key: "health", label: "בריאות ושירותים", icon: "🏥", score: clamp(3 + osm.clinics * 0.7 + osm.pharmacies * 0.8 + osm.supermarkets * 0.5),
    highlights: [`${osm.clinics} מרפאות`, `${osm.pharmacies} בתי מרקחת`, `${osm.supermarkets} סופרמרקטים`], source: "OpenStreetMap" });
  const mamad = target.buildYear ? target.buildYear >= 1993 : undefined;
  if (alert) scores.push({ key: "safety", label: "מיגון", icon: "🛡", score: clamp((mamad === true ? 7.5 : mamad === false ? 4 : 5.5) + (osm ? Math.min(osm.shelters, 5) * 0.3 : 0) - (alert.countdownSec <= 15 ? 1 : 0)),
    highlights: [mamad === true ? "ממ\"ד (סביר)" : mamad === false ? "ללא ממ\"ד" : "ממ\"ד לא ידוע", `${alert.countdownSec} שנ' התגוננות`], source: "פיקוד העורף" });
  if (ant || fuel) {
    const hits = F.filter((f) => f.layer === "environment" && ["watch", "warning"].includes(f.severity) && f.code !== "ENV-03").length;
    scores.push({ key: "environment", label: "סביבה", icon: "🌿", score: clamp(9 - hits * 1.4 + (osm?.nearestParkM != null && osm.nearestParkM < 300 ? 0.6 : 0)),
      highlights: [hits ? `${hits} מפגעים לבדיקה` : "ללא מפגעים מתועדים", osm?.nearestParkM != null ? `גינה ${osm.nearestParkM} מ'` : ""].filter(Boolean), source: "המשרד להגנת הסביבה, משרד האנרגיה" });
  }
  scores.push({ key: "investment", label: "פוטנציאל השבחה", icon: "📈", score: clamp(5 + (insideRenewal ? 2 : 0) + (transitPlanned ? 1.5 : 0) - (cons?.hit ? 1 : 0)),
    highlights: [insideRenewal ? "התחדשות עירונית" : "ללא התחדשות בתחום", transitPlanned ? `${transitPlanned.subject} מתוכנן` : ""].filter(Boolean), source: "מינהל התכנון" });

  const area = target.areaSqm ?? 90;
  const monthly: MonthlyCosts = {
    arnona: Math.round((area * 6.2) / 10) * 10,
    vaad: target.elevator ? (age && age > 25 ? 350 : 450) : 200,
    insurance: 220,
    maintenanceReserve: age && age > 40 ? 450 : age && age > 20 ? 280 : 150,
  };
  notChecked.push("ארנונה וועד בית — הערכה בלבד; בקשו מהמוכר חשבון אחרון");

  return {
    target, findings: F, plans, comps, monthly, areaScores: scores,
    inspection: inspectionPlan(target, { preSeismicCode: !!target.buildYear && target.buildYear < 1980, noisy: osm?.mainRoadM != null && osm.mainRoadM <= 40 }),
    documents: officialDocuments({ renewal: !!insideRenewal }),
    notChecked,
    confidence: { price: comps.length >= 3 ? "medium" : comps.length ? "low" : "none", legal: "none", planning: xplan ? "high" : "none",
      environment: ant && fuel ? (osm ? "high" : "medium") : "low", security: alert ? (crime ? "high" : "medium") : crime ? "medium" : "none", neighborhood: edu && transit ? (osm ? "high" : "medium") : "low", investment: "medium" },
    scoreBoost: { investment: inv }, precision: g.precision, geoSource: geoRef,
    extras, scanLog: log, extraSources,
    pois: [transit, edu, ant, fuel, osm].flatMap((x) => x?.points ?? []).filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lng) && x.d <= 900),
  };
}

function kindOf(p: RawPlan): PlanItem["kind"] {
  const t = `${p.name} ${p.objectives}`;
  if (/התחדשות|פינוי|בינוי|תמ"?א\s?38|הריסה ובני|עיבוי/.test(t)) return "urban-renewal";
  if (/מטרו|רכבת|רק"?ל|תחבורה ציבורית|נת"?צ/.test(t)) return "transit";
  if (/מגדל|קומות/.test(t) || p.unitsAdded >= 40) return "tower";
  if (/הרחבת דרך|כביש|מחלף|צומת|דרך מס|התוויית דרך|הסדרת דרך/.test(t)) return "road";
  if (/מבנים ומוסדות ציבור|מבני ציבור|בית ספר|שצ"?פ|גן ציבורי/.test(t)) return "public";
  return "other";
}
const inProgress = (p: RawPlan) => !/אישור|מאושרת|בוטלה|נדחתה/.test(p.status) || (!!p.approvedDate && Date.parse(p.approvedDate) > Date.now() - 3 * 365 * 24 * 3600 * 1000);

function toPlanItem(p: RawPlan, source: SourceRef): PlanItem {
  const kind = kindOf(p);
  const approved = /אישור|מאושרת/.test(p.status);
  return {
    id: p.number, name: p.name, status: p.shortStatus || p.status, distanceM: p.distanceM,
    impact: kind === "urban-renewal" || kind === "public" || kind === "transit" ? "positive" : kind === "road" || kind === "tower" ? "negative" : "mixed",
    kind, polygon: p.polygon,
    meaning: [p.objectives && p.objectives.slice(0, 260) + (p.objectives.length > 260 ? "…" : ""), p.unitsAdded && p.areaDunam <= 50 ? `תוספת כ-${p.unitsAdded} יח"ד.` : ""].filter(Boolean).join(" ") || p.landuse,
    eta: approved ? `מאושרת${p.approvedDate ? ` (${p.approvedDate.slice(0, 4)})` : ""} — מימוש תלוי ביזם ובהיתרים` : /הפקדה/.test(p.status) ? "בהפקדה — אישור בדרך כלל תוך 1–2 שנים" : "בשלבי תכנון — שנים עד מימוש",
    source: { ...source, url: p.url ?? source.url },
  };
}

/** ניתוח עסקאות השוואה שהוזנו */
export function trendFromComps(comps: Comparable[]) {
  const byYear = new Map<number, number[]>();
  for (const c of comps) {
    const y = Number((c.date.match(/(20\d\d)/) ?? [])[1]);
    if (y) byYear.set(y, [...(byYear.get(y) ?? []), c.adjPpsqm ?? c.price / c.areaSqm]);
  }
  const trend = [...byYear.entries()].filter(([, v]) => v.length >= 2).map(([year, v]) => ({ year, ppsqm: Math.round(median(v)) })).sort((a, b) => a.year - b.year);
  return trend.length >= 2 ? trend : undefined;
}

export { nis };

/** נתונים ציבוריים אמיתיים לכתובת — משמש גם את התדריך לדוגמה (שאר חלקיו להמחשה) */
export async function extrasFor(lat: number, lng: number, cityName: string, neighborhood?: string): Promise<Extras> {
  const city = await cityInfo(cityName).catch(() => null);
  const [cbs, crime, soil, air, elev, landUse, pipes] = await Promise.all([
    priceIndex(city?.nafa).catch(() => null), city ? crimeAround(city, neighborhood).catch(() => null) : null, soilAround(lat, lng).catch(() => null),
    airQuality(lat, lng).catch(() => null), elevation(lat, lng).catch(() => null), landUseAround(lat, lng).catch(() => null), pipelinesAround(lat, lng).catch(() => null),
  ]);
  return {
    priceIndex: cbs ? { region: cbs.region, series: cbs.series.slice(-72), national: cbs.national.slice(-72), yoy: cbs.yoy, fiveY: cbs.fiveY, nationalYoy: cbs.nationalYoy, latest: cbs.latest } : undefined,
    crime: crime ? { city: crime.city, year: crime.year, total: crime.total, byYear: crime.byYear, groups: crime.groups.slice(0, 12), area: crime.area, areas: crime.areas } : undefined,
    soil: soil ? { sites: soil.sites.slice(0, 12) } : undefined,
    air: air ? { pm25: air.pm25, pm10: air.pm10, no2: air.no2, o3: air.o3, days: air.days } : undefined,
    elevationM: elev?.m,
    landUse: landUse ? { radius: landUse.radius, slices: landUse.slices, atHome: landUse.atHome, coverage: landUse.coverage, cells: landUse.cells } : undefined,
    pipes: pipes ? { gasM: pipes.gasM, fuelM: pipes.fuelM } : undefined,
  };
}
