// מנוע הפקת התדריך: סימון מטרה → איסוף → הצלבה → ציון → תדריך.
import { randomUUID } from "node:crypto";
import { demoBundle, SRC, type DemoBundle } from "./demo-data";
import { costBreakdown, nis, pct } from "./finance";
import { areaScores, inspectionPlan, officialDocuments } from "./insights";
import { LAYERS, layerScore, overall, priceAnalysis, verdictFor } from "./scoring";
import { collectLive, trendFromComps, type CompInput, type ScanCallback } from "./live-report";
import { pickExtra, type PropertyExtra } from "./types";
import type { AreaScore, Finding, InspectionPlan, LayerResult, MarketData, MonthlyCosts, OfficialDoc, Purpose, Report, SourceRef, Target } from "./types";
import { median } from "./scoring";

/** מצב דמו רק כשמבקשים במפורש. ברירת המחדל: נתוני אמת. */
export const isDemo = () => process.env.DEMO_MODE === "true";

export interface CreateInput extends PropertyExtra {
  address: string;
  askingPrice?: number;
  areaSqm?: number;
  rooms?: number;
  floor?: number;
  buildYear?: number;
  purpose?: Purpose;
  equity?: number;
  monthlyIncome?: number;
  parking?: boolean;
  elevator?: boolean;
  totalFloors?: number;
  apartment?: string;
  entrance?: string;
  /** עסקאות השוואה שהמשתמש הוסיף (מ-nadlan.gov.il) */
  comps?: CompInput[];
}

export async function buildReport(input: CreateInput, opts: { sample?: boolean; onEvent?: ScanCallback } = {}): Promise<Report> {
  // התדריך לדוגמה תמיד מנתוני הדגמה; כל השאר — מנתוני אמת (אלא אם DEMO_MODE=true)
  return opts.sample || isDemo() ? fromBundle(demoBundle(input), opts) : await buildLive(input, opts.onEvent);
}

/** בונה מחדש תדריך קיים עם קלט מעודכן (למשל עסקאות שנוספו) ושומר על המזהה */
export async function rebuildReport(prev: Report, patch: Partial<CreateInput>): Promise<Report> {
  const t = prev.target;
  const input: CreateInput = {
    address: t.input, askingPrice: t.askingPrice, areaSqm: t.areaSqm, rooms: t.rooms, floor: t.floor, totalFloors: t.totalFloors, buildYear: t.buildYear, apartment: t.apartment, entrance: t.entrance, ...pickExtra(t),
    purpose: t.purpose, equity: t.equity, monthlyIncome: t.monthlyIncome, parking: t.parking, elevator: t.elevator,
    comps: prev.comparables.map((c) => ({ address: c.address, date: c.date, rooms: c.rooms, areaSqm: c.areaSqm, floor: c.floor, price: c.price })),
    ...patch,
  };
  const r = await buildLive(input);
  return { ...r, id: prev.id, createdAt: prev.createdAt, scanLog: prev.scanLog ?? r.scanLog };
}

function priceFindings(target: Target, price: NonNullable<ReturnType<typeof priceAnalysis>>, n: number, src: SourceRef): Finding[] {
  const out: Finding[] = [];
  if (!target.askingPrice) return out;
  const gp = Math.round(price.gapPct * 100);
  if (gp >= 6) out.push({ code: "PRC-01", layer: "price", severity: "warning", title: `המחיר המבוקש גבוה בכ-${gp}% מעסקאות דומות`,
    detail: `מבוקש ${nis(price.askingPpsqm)} למ"ר מול חציון מנורמל של ${nis(price.medianPpsqm)} למ"ר ב-${n} עסקאות.`,
    action: `שמאי הבנק יעריך כנראה סביב ${nis(price.fair)}. כל שקל מעל זה ממומן מההון העצמי שלכם, לא מהמשכנתא.`,
    costImpact: { low: Math.round(target.askingPrice - price.fairRange.high), high: Math.round(target.askingPrice - price.fairRange.low), label: "תשלום מעל השוק" }, source: src });
  else if (gp >= 2) out.push({ code: "PRC-02", layer: "price", severity: "watch", title: `המחיר גבוה מעט מהשוק (כ-${gp}%)`,
    detail: `מבוקש ${nis(price.askingPpsqm)} למ"ר מול חציון ${nis(price.medianPpsqm)} למ"ר.`, action: "פער רגיל למשא ומתן — אל תשלמו את המחיר המבוקש.", source: src });
  else if (gp <= -4) out.push({ code: "PRC-03", layer: "price", severity: "positive", title: `המחיר נמוך בכ-${-gp}% מהשוק`,
    detail: "הזדמנות — או סימן לבעיה שלא ראינו. מחיר נמוך דורש בדיקה כפולה.",
    action: "שאלו ישירות למה המחיר נמוך. בדקו במיוחד מצב משפטי, ליקויי בנייה ונזילות בבניין.", source: src, sellerQuestion: "למה המחיר נמוך מעסקאות דומות בסביבה?" });
  else out.push({ code: "PRC-04", layer: "price", severity: "positive", title: "המחיר בטווח השוק", detail: `מבוקש ${nis(price.askingPpsqm)} למ"ר מול חציון ${nis(price.medianPpsqm)} למ"ר.`, source: src });
  return out;
}

// ───────── מצב דמו: תדריך מלא ועקבי ─────────
function fromBundle(b: DemoBundle, opts: { sample?: boolean }): Report {
  const { target, comps, plans, city } = b;
  const findings = [...b.findings];
  const price = priceAnalysis(target, comps);

  // שוק
  const last = b.trend[b.trend.length - 1].ppsqm, prev = b.trend[b.trend.length - 2].ppsqm, first = b.trend[1].ppsqm;
  const valueBase = target.askingPrice ?? price?.fair ?? 0;
  const rentMonthly = Math.round((valueBase * (city.yieldPct / 100)) / 12 / 100) * 100;
  const ppsqm = (c: (typeof comps)[number]) => c.adjPpsqm ?? c.price / c.areaSqm;
  const sameBuilding = comps.filter((c) => c.distanceM === 0);
  const streetName = target.normalizedAddress.replace(/\d+.*$/, "").trim();
  const sameStreet = comps.filter((c) => streetName && c.address.startsWith(streetName));
  const market: MarketData | undefined = price ? {
    cityPpsqm: city.ppsqm,
    buildingPpsqm: sameBuilding.length ? Math.round(median(sameBuilding.map(ppsqm))) : undefined,
    streetPpsqm: sameStreet.length ? Math.round(median(sameStreet.map(ppsqm))) : undefined,
    areaMedianPpsqm: price.medianPpsqm,
    fairPrice: price.fair,
    fairRange: price.fairRange,
    askingGapPct: target.askingPrice ? price.gapPct : undefined,
    trend: b.trend,
    yoyPct: (last - prev) / prev,
    fiveYearPct: (last - first) / first,
    rentMonthly,
    grossYieldPct: valueBase ? (rentMonthly * 12) / valueBase : 0,
    daysOnMarket: b.daysOnMarket,
    liquidity: b.daysOnMarket < 60 ? "high" : b.daysOnMarket < 100 ? "medium" : "low",
    source: SRC.deals(),
  } : undefined;

  // ממצאי מחיר והשקעה (נגזרים)
  if (price) findings.unshift(...priceFindings(target, price, comps.length, SRC.model()));
  if (market) {
    findings.push({ code: "INV-01", layer: "investment", severity: market.fiveYearPct! > 0.2 ? "positive" : "info",
      title: `עליית מחירים של ${pct(market.fiveYearPct!)} ב-5 שנים באזור`, detail: `שינוי שנתי אחרון: ${pct(market.yoyPct!, 1)}. מגמה אינה הבטחה — הקצב התמתן מאז 2023.`, source: SRC.deals() });
    findings.push({ code: "INV-02", layer: "investment", severity: market.grossYieldPct! >= 0.032 ? "positive" : "info",
      title: `תשואת שכירות ברוטו ${pct(market.grossYieldPct!, 1)}`, detail: `שכר דירה משוער ${nis(market.rentMonthly!)} לחודש. נטו, אחרי מס, תחזוקה וחודשים ריקים — בערך פחות אחוז.`, source: SRC.rent() });
    findings.push({ code: "INV-03", layer: "investment", severity: market.liquidity === "low" ? "watch" : "info",
      title: `נזילות ${market.liquidity === "high" ? "גבוהה" : market.liquidity === "medium" ? "בינונית" : "נמוכה"} · ${market.daysOnMarket!} ימים בממוצע למכירה`,
      detail: "כמה זמן לוקח למכור דירה דומה באזור. משפיע על כוח המיקוח שלכם עכשיו ועל היכולת למכור בעתיד.", source: SRC.model() });
  }

  const kinds = plans.map((p) => p.kind);
  let inv = 66 + (kinds.includes("urban-renewal") ? 10 : 0) + (kinds.includes("transit") ? 7 : 0) + (kinds.includes("public") ? 3 : 0) - (kinds.includes("road") ? 5 : 0);
  if (market) inv += Math.round(Math.min(8, market.fiveYearPct! * 20)) + (market.grossYieldPct! >= 0.032 ? 3 : 0) - (market.liquidity === "low" ? 4 : 0);

  const layers: LayerResult[] = LAYERS.map((l) => {
    const fs = findings.filter((f) => f.layer === l.id);
    let score = layerScore(fs);
    if (l.id === "price" && price) score = price.score;
    if (l.id === "investment") score = Math.max(5, Math.min(95, inv));
    return { id: l.id, code: l.code, title: l.title, score, confidence: l.id === "legal" ? "medium" : "high", findings: fs, bottomLine: bottomLine(l.id, score, fs) };
  });

  const hasCritical = findings.some((f) => f.severity === "critical");
  const overallScore = overall(Object.fromEntries(layers.map((l) => [l.id, l.score])));
  const { verdict, tone } = verdictFor(overallScore, hasCritical);
  const rank = { critical: 0, warning: 1, watch: 2, info: 3, positive: 4, ok: 5 } as const;
  const redFlags = findings.filter((f) => ["critical", "warning", "watch"].includes(f.severity)).sort((a, b) => rank[a.severity] - rank[b.severity]).slice(0, 4);

  const age = 2026 - (target.buildYear ?? 2000);
  const monthly: MonthlyCosts = {
    arnona: Math.round((city.arnona * (target.areaSqm ?? 90)) / 10) * 10,
    vaad: target.elevator ? (age > 25 ? 350 : 450) : 180,
    insurance: 240,
    maintenanceReserve: age > 40 ? 450 : age > 20 ? 280 : 130,
  };

  return { ...assemble({ target, findings, layers, comps, plans, market, monthly, price, overallScore, verdict, tone, redFlags, sample: opts.sample, demo: true,
    areaScores: areaScores(b, market?.fiveYearPct ?? 0), inspection: inspectionPlan(target, { renovatedRecently: b.area.renovatedRecently, ...b.flags }), documents: officialDocuments(b.flags) }),
    pois: demoPois(target.lat, target.lng) };
}

// ───────── מצב חי: מקורות מחוברים בלבד; שכבות שלא חוברו מסומנות "לא נבדק" ─────────
async function buildLive(input: CreateInput, onEvent?: ScanCallback): Promise<Report> {
  const p = await collectLive(input, onEvent);
  const { target, comps, plans } = p;
  const findings = [...p.findings];
  const price = comps.length >= 2 ? priceAnalysis(target, comps) : null;
  let market: MarketData | undefined;
  if (price) {
    const ppsqm = (c: (typeof comps)[number]) => c.adjPpsqm ?? c.price / c.areaSqm;
    const street = target.normalizedAddress.replace(/\s*\d+.*$/, "").trim();
    const sameStreet = comps.filter((c) => street && c.address.includes(street));
    const trend = trendFromComps(comps);
    market = {
      areaMedianPpsqm: price.medianPpsqm, fairPrice: price.fair, fairRange: price.fairRange,
      streetPpsqm: sameStreet.length ? Math.round(median(sameStreet.map(ppsqm))) : undefined,
      askingGapPct: target.askingPrice ? price.gapPct : undefined,
      trend, fiveYearPct: trend ? (trend[trend.length - 1].ppsqm - trend[0].ppsqm) / trend[0].ppsqm : undefined,
      yoyPct: trend && trend.length >= 2 ? (trend[trend.length - 1].ppsqm - trend[trend.length - 2].ppsqm) / trend[trend.length - 2].ppsqm : undefined,
      compsCount: comps.length, source: comps[0].source,
    };
    findings.unshift(...priceFindings(target, price, comps.length, comps[0].source));
  } else if (comps.length === 1) p.notChecked.unshift("שווי שוק — נדרשות לפחות 2 עסקאות השוואה");
  else if (comps.length >= 2 && !target.areaSqm) p.notChecked.unshift("שווי שוק — חסר שטח הדירה (מ\"ר). הזינו אותו בפרטי הנכס ועדכנו");

  const layers: LayerResult[] = LAYERS.map((l) => {
    const fs = findings.filter((f) => f.layer === l.id);
    const confidence = l.id === "price" && price ? (comps.length >= 5 ? "high" : comps.length >= 3 ? "medium" : "low") : p.confidence[l.id] ?? "medium";
    let score = layerScore(fs) + (p.scoreBoost[l.id] ?? 0);
    if (l.id === "price" && price) score = price.score;
    score = Math.max(5, Math.min(97, score));
    return { id: l.id, code: l.code, title: l.title, score, confidence, findings: fs,
      bottomLine: confidence === "none" ? (l.id === "price" ? "לא נבדק — הוסיפו עסקאות השוואה כדי לקבל שווי וטווח הצעה." : l.id === "legal" ? "לא נבדק אוטומטית — דורש נסח טאבו ועורך דין." : "לא נבדק — המקור לא היה זמין.") : bottomLine(l.id, score, fs) };
  });
  const scored = layers.filter((l) => l.confidence !== "none");
  const hasCritical = findings.some((f) => f.severity === "critical");
  const overallScore = overall(Object.fromEntries(scored.map((l) => [l.id, l.score])));
  let { verdict, tone } = verdictFor(overallScore, hasCritical);
  if (!price && tone !== "stop") verdict += " · לפני בדיקת מחיר ומשפט";
  const rank = { critical: 0, warning: 1, watch: 2, info: 3, positive: 4, ok: 5 } as const;
  const redFlags = findings.filter((f) => ["critical", "warning", "watch"].includes(f.severity)).sort((a, b) => rank[a.severity] - rank[b.severity]).slice(0, 4);
  const r = assemble({ target, findings, layers, comps, plans, market, monthly: p.monthly, price, overallScore, verdict, tone, redFlags, demo: false,
    areaScores: p.areaScores, inspection: p.inspection, documents: p.documents });
  return { ...r, notChecked: p.notChecked, geoPrecision: p.precision, pois: p.pois, extras: p.extras, scanLog: p.scanLog, sources: dedupeSources([p.geoSource, ...r.sources, ...p.extraSources]) };
}

// ───────── הרכבת התדריך ─────────
function assemble(a: {
  target: Target; findings: Finding[]; layers: LayerResult[]; comps: Report["comparables"]; plans: Report["plans"];
  market?: MarketData; monthly?: MonthlyCosts; price: ReturnType<typeof priceAnalysis>; overallScore: number;
  verdict: string; tone: Report["verdictTone"]; redFlags: Finding[]; demo: boolean; sample?: boolean;
  areaScores?: AreaScore[]; inspection?: InspectionPlan; documents: OfficialDoc[];
}): Report {
  const { target, findings, price } = a;
  const sources = dedupeSources([...a.comps.map((c) => c.source), ...a.plans.map((p) => p.source), ...findings.map((f) => f.source), ...(a.market ? [a.market.source] : [])]);

  const pros = findings.filter((f) => f.severity === "positive").map((f) => f.title).slice(0, 6);
  const cons = findings.filter((f) => ["critical", "warning", "watch"].includes(f.severity))
    .sort((x, y) => sevRank(x) - sevRank(y)).map((f) => f.title).slice(0, 6);

  const args: string[] = [];
  if (price && target.askingPrice && price.gapPct > 0.01)
    args.push(`עסקאות השוואה: חציון של ${nis(price.medianPpsqm)} למ"ר מול ${nis(price.askingPpsqm)} מבוקש — פער של ${Math.round(price.gapPct * 100)}%. הציגו את הטבלה.`);
  for (const f of findings) if (f.costImpact && f.costImpact.low > 0 && f.layer !== "price")
    args.push(`${f.title} — עלות משוערת ${nis(f.costImpact.low)}–${nis(f.costImpact.high)} (${f.costImpact.label}).`);
  if (a.market?.daysOnMarket && a.market.liquidity !== "high") args.push(`דירות דומות נמכרות באזור תוך ${a.market.daysOnMarket} ימים בממוצע — אתם קונה רציני עם מימון מוכן, וזה שווה הנחה.`);
  if (a.inspection && a.inspection.risk !== "low") args.push("ממצאי בדק בית מתומחרים (מה הבעיה, מה התיקון, כמה עולה) — הציגו סעיפים, לא תחושות. בחרו בין תיקון ע\"י המוכר לבין הפחתה במחיר, ועגנו בחוזה.");
  args.push("אישור עקרוני למשכנתא ביד מחזק כל הצעה — הציגו אותו.");

  const changers: string[] = [];
  for (const f of findings) {
    if (f.code === "LEG-06") changers.push("מחיקת הערת האזהרה של הצד השלישי לפני חתימה");
    if (f.code === "PLN-07") changers.push("סעיף בהסכם: היטל השבחה בגין תוכניות קיימות — על המוכר");
    if (f.code === "LEG-03") changers.push("הצגת היתר לכל שטח הדירה, או הפחתה במחיר בגובה השטח הלא מוכר");
    if (f.code === "LEG-05") changers.push("צו ירושה רשום וחתימת כל היורשים");
    if (f.code === "SEC-03") changers.push("מרחב מוגן נגיש בזמן ההתגוננות (מקלט בבניין תקין)");
  }
  if (price && target.askingPrice && price.gapPct > 0.02) changers.unshift(`הורדת מחיר לסביבות ${nis(price.negotiation.high)} תעלה את ציון המחיר ואת ההמלצה`);

  const sq = findings.map((f) => f.sellerQuestion).filter((q): q is string => !!q);
  sq.push("כמה זמן הדירה מוצעת למכירה, והאם היו הצעות?", "מה גובה ועד הבית, והאם יש גבייה מיוחדת מתוכננת (גג, צנרת, חזית)?", "האם היו נזילות או רטיבות בשנים האחרונות? מתי טופלו?", "מה נכלל במחיר (מזגנים, מטבח, ארונות, דוד שמש)?", "האם הדירה שופצה? אפשר לקבל פירוט עבודות וקבלות?", "האם תאפשרו בדק בית הנדסי לפני החתימה?", "מה מועד הפינוי הגמיש ביותר עבורכם?");

  const report: Report = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    tier: "full",
    target,
    overallScore: a.overallScore,
    verdict: a.verdict,
    verdictTone: a.tone,
    executiveSummary: executiveSummary(target, price, a.redFlags, a.market, a.plans),
    negotiation: price && target.askingPrice ? price.negotiation : undefined,
    negotiationArguments: args.slice(0, 6),
    pros, cons, verdictChangers: [...new Set(changers)].slice(0, 5),
    layers: a.layers,
    comparables: a.comps,
    plans: a.plans,
    market: a.market,
    monthly: a.monthly,
    redFlags: a.redFlags,
    status: {
      issues: findings.filter((f) => f.severity === "critical" || f.severity === "warning").length,
      attention: findings.filter((f) => f.severity === "watch").length,
      ok: findings.filter((f) => f.severity === "ok" || f.severity === "positive").length,
    },
    areaScores: a.areaScores,
    inspection: a.inspection,
    documents: a.documents,
    sellerQuestions: [...new Set(sq)],
    sources,
    demo: a.demo,
    sample: a.sample,
  };
  return report;
}

const sevRank = (f: Finding) => ({ critical: 0, warning: 1, watch: 2, info: 3, positive: 4, ok: 5 })[f.severity];

function bottomLine(id: string, score: number, fs: Finding[]): string {
  const worst = [...fs].sort((a, b) => sevRank(a) - sevRank(b))[0];
  if (worst?.severity === "critical") return `חוסם: ${worst.title}. לא להתקדם לפני בירור משפטי.`;
  if (id === "price") return score >= 80 ? "המחיר הוגן ביחס לשוק." : score >= 65 ? "יש מרווח למשא ומתן — אל תשלמו את המחיר המבוקש." : "המחיר גבוה מהשוק. בלי הנחה משמעותית, העסקה לא כדאית.";
  if (score >= 80) return "חזק — אין כאן סיבה לדאגה.";
  if (score >= 65) return worst && worst.severity !== "positive" ? `סביר. לבדוק: ${worst.title}.` : "סביר.";
  return worst ? `חלש — ${worst.title}. נדרש בירור לפני התקדמות.` : "חלש — נדרש בירור לפני התקדמות.";
}

function executiveSummary(t: Target, price: ReturnType<typeof priceAnalysis>, flags: Finding[], m: MarketData | undefined, plans: Report["plans"]): string {
  const parts: string[] = [];
  if (price && t.askingPrice) {
    const gp = Math.round(price.gapPct * 100);
    parts.push(gp > 1 ? `המחיר המבוקש גבוה בכ-${gp}% מעסקאות דומות; שווי שוק משוער ${nis(price.fair)}.` : gp < -3 ? `המחיר המבוקש נמוך בכ-${-gp}% מעסקאות דומות — הזדמנות שדורשת בדיקה כפולה.` : `המחיר המבוקש בטווח השוק (${nis(price.fair)} בממוצע).`);
  }
  const renewal = plans.find((p) => p.kind === "urban-renewal" && (p.distanceM ?? 99) <= 15);
  if (renewal) parts.push(`הבניין בתחום תוכנית התחדשות ${renewal.id} ("${renewal.name}", ${renewal.status}) — פוטנציאל השבחה, לא ודאות.`);
  const open = flags.filter((f) => !(price && f.layer === "price"));
  if (open.length) parts.push(`לבירור לפני חתימה: ${open.map((f) => f.title).join("; ")}.`);
  if (price && t.askingPrice) {
    const c = costBreakdown({ price: price.negotiation.high, purpose: t.purpose, withBroker: true });
    parts.push(`הצעה מומלצת: פתיחה ב-${nis(price.negotiation.opening)}, יעד ${nis(price.negotiation.low)}–${nis(price.negotiation.high)}. עלות כוללת כולל מיסים ונלוות: כ-${nis(c.totalCost)}.`);
  }
  if (m?.rentMonthly && m.grossYieldPct) parts.push(`שכר דירה משוער ${nis(m.rentMonthly)} (${pct(m.grossYieldPct, 1)} ברוטו).`);
  return parts.join(" ");
}

const stripUndef = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
function dedupeSources(list: SourceRef[]): SourceRef[] {
  const m = new Map<string, SourceRef>();
  for (const s of list) m.set(`${s.id}|${s.name}`, s);
  return [...m.values()];
}

/** נקודות עניין להמחשה בתדריך הדמו (דטרמיניסטיות לפי המיקום) */
function demoPois(lat: number, lng: number) {
  let seed = Math.abs(Math.round(lat * 1e4 + lng * 1e4)) || 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const plan: [string, string, number, number][] = [["bus", "תחנת אוטובוס", 14, 450], ["school", "בית ספר", 4, 800], ["kinder", "גן ילדים", 7, 550],
    ["park", "גינה ציבורית", 4, 600], ["clinic", "מרפאה", 3, 700], ["shop", "סופרמרקט", 3, 500], ["shelter", "מקלט ציבורי", 3, 350], ["antenna", "אנטנה", 1, 120], ["fuel", "תחנת דלק", 1, 750], ["rail", "תחנת רכבת", 1, 880]];
  return plan.flatMap(([kind, name, n, max]) => Array.from({ length: n }, () => {
    const d = 60 + rnd() * (max - 60), a = rnd() * Math.PI * 2;
    return { kind, name, d: Math.round(d), lat: lat + (d * Math.sin(a)) / 111_320, lng: lng + (d * Math.cos(a)) / (111_320 * Math.cos((lat * Math.PI) / 180)) };
  }));
}
