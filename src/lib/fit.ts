// F44/F45 — התאמה אישית: פרופיל, משקלות ותנאי חובה. משותף לתדריך ולמסך ההשוואה,
// כדי שכמה נכסים יימדדו באותן העדפות בדיוק. טהור (בלי שרת) — רץ גם בדפדפן.
import type { LayerId, Report } from "./types";

export type Domain = Exclude<LayerId, "investment">;
export const DOMAINS: { id: Domain; label: string }[] = [
  { id: "price", label: "מחיר" },
  { id: "planning", label: "תכנון" },
  { id: "neighborhood", label: "שכונה ושירותים" },
  { id: "environment", label: "סביבה" },
  { id: "security", label: "מיגון וביטחון" },
  { id: "legal", label: "משפט ורישום" },
];

/** הנתונים שהחישוב צריך מתדריך — מחולצים בשרת ונשלחים ללקוח */
export interface FitData {
  scores: Partial<Record<Domain, number>>;
  elevator?: boolean; parking?: boolean; mamad?: boolean; floor?: number; ground: boolean;
  nearest: Partial<Record<NearKind, number>>;
  /** אילו מקורות ענו — כדי להבדיל "אין" מ"לא ידוע" */
  covered: Partial<Record<NearKind, boolean>>;
}
type NearKind = "school" | "kinder" | "bus" | "rail" | "park" | "clinic" | "shop" | "shelter";
const SOURCE_OF: Record<NearKind, string> = { school: "edu", kinder: "edu", bus: "transit", rail: "osm", park: "osm", clinic: "osm", shop: "osm", shelter: "osm" };
const KINDS: Record<NearKind, string[]> = { school: ["school"], kinder: ["kinder"], bus: ["bus", "brt"], rail: ["rail", "lrt"], park: ["park"], clinic: ["clinic"], shop: ["shop"], shelter: ["shelter"] };

export function fitData(r: Report): FitData {
  const scores: FitData["scores"] = {};
  for (const d of DOMAINS) {
    const l = r.layers.find((x) => x.id === d.id);
    if (l && l.confidence !== "none") scores[d.id] = l.score;
  }
  const ok = new Set((r.scanLog ?? []).filter((e) => e.ok).map((e) => e.id));
  const nearest: FitData["nearest"] = {}, covered: FitData["covered"] = {};
  for (const k of Object.keys(KINDS) as NearKind[]) {
    const d = (r.pois ?? []).filter((p) => KINDS[k].includes(p.kind)).map((p) => p.d).sort((a, b) => a - b)[0];
    if (d != null) nearest[k] = Math.round(d);
    // תדריך דמו / ישן בלי יומן סריקה: יש נקודות = יש כיסוי
    covered[k] = r.scanLog ? ok.has(SOURCE_OF[k]) : d != null;
  }
  const t = r.target;
  return {
    scores, elevator: t.elevator, parking: t.parking, mamad: t.mamad, floor: t.floor,
    ground: t.floor === 0 || t.propertyType === "garden" || t.propertyType === "cottage", nearest, covered,
  };
}

// ── תנאי חובה ──
export type MustId = "elevator" | "parking" | "mamad" | "school" | "kinder" | "bus" | "rail" | "park" | "clinic" | "shelter";
export const MUSTS: { id: MustId; label: string; m?: number }[] = [
  { id: "elevator", label: "מעלית (או קומת קרקע)" },
  { id: "parking", label: "חניה" },
  { id: "mamad", label: "ממ\"ד בדירה" },
  { id: "kinder", label: "גן ילדים עד 500 מ'", m: 500 },
  { id: "school", label: "בית ספר עד 800 מ'", m: 800 },
  { id: "bus", label: "תחנת אוטובוס עד 300 מ'", m: 300 },
  { id: "rail", label: "רכבת / רכבת קלה עד 900 מ'", m: 900 },
  { id: "park", label: "גינה או פארק עד 400 מ'", m: 400 },
  { id: "clinic", label: "מרפאה עד 600 מ'", m: 600 },
  { id: "shelter", label: "מקלט ציבורי עד 150 מ'", m: 150 },
];
export type MustState = "met" | "contradicts" | "unknown";
export function mustState(id: MustId, f: FitData): { state: MustState; note: string } {
  const tri = (v: boolean | undefined, yes: string, no: string) =>
    v === true ? { state: "met" as const, note: yes } : v === false ? { state: "contradicts" as const, note: no } : { state: "unknown" as const, note: "לא הוזן — בררו" };
  if (id === "elevator") return f.ground ? { state: "met", note: "קומת קרקע" } : tri(f.elevator, "יש מעלית", "אין מעלית");
  if (id === "parking") return tri(f.parking, "יש חניה", "אין חניה");
  if (id === "mamad") return tri(f.mamad, "יש ממ\"ד", "אין ממ\"ד");
  const m = MUSTS.find((x) => x.id === id)!.m!;
  const d = f.nearest[id as NearKind];
  if (d != null) return d <= m ? { state: "met", note: `${d} מ' (קו אווירי)` } : { state: "contradicts", note: `הקרוב ${d} מ'` };
  return f.covered[id as NearKind] ? { state: "contradicts", note: "לא נמצא ברדיוס שנבדק" } : { state: "unknown", note: "המקור לא ענה בסריקה" };
}

// ── פרופילים ──
export type ProfileId = "couple" | "family" | "first" | "upgrade" | "senior" | "access" | "wfh" | "investor" | "pro";
export type Weights = Record<Domain, number>;
const W = (price: number, planning: number, neighborhood: number, environment: number, security: number, legal: number): Weights => ({ price, planning, neighborhood, environment, security, legal });
export const PROFILES: { id: ProfileId; label: string; weights: Weights; musts: MustId[] }[] = [
  { id: "first", label: "דירה ראשונה", weights: W(5, 3, 3, 2, 3, 4), musts: [] },
  { id: "couple", label: "זוג", weights: W(4, 2, 4, 3, 3, 3), musts: [] },
  { id: "family", label: "משפחה עם ילדים", weights: W(3, 3, 5, 4, 5, 3), musts: ["kinder", "school"] },
  { id: "upgrade", label: "משפרי דיור", weights: W(3, 4, 4, 4, 4, 3), musts: ["parking"] },
  { id: "senior", label: "גיל שלישי", weights: W(3, 2, 4, 4, 4, 3), musts: ["elevator", "clinic", "bus"] },
  { id: "access", label: "נגישות", weights: W(3, 2, 4, 3, 4, 3), musts: ["elevator", "parking"] },
  { id: "wfh", label: "עבודה מהבית", weights: W(3, 4, 3, 5, 3, 3), musts: [] },
  { id: "investor", label: "משקיע", weights: W(5, 5, 3, 1, 2, 4), musts: [] },
  { id: "pro", label: "איש מקצוע", weights: W(3, 3, 3, 3, 3, 3), musts: [] },
];

export interface Prefs { profile: ProfileId; weights: Weights; musts: MustId[]; kids: number[] }
export const DEFAULT_PREFS: Prefs = { profile: "first", weights: PROFILES[0].weights, musts: [], kids: [] };
export const PREFS_KEY = "homint_prefs";

/** גילאי ילדים → צרכים קרובים (בלי שמות, בלי הבטחת רישום) */
export function kidsNeeds(kids: number[]) {
  const out: { must: MustId; text: string }[] = [];
  for (const a of kids) {
    if (a < 3) out.push({ must: "kinder", text: `בן/בת ${a}: גן בעוד ${3 - a === 0 ? "פחות משנה" : `${3 - a} שנים`}, כיתה א' בעוד ${6 - a} שנים` });
    else if (a < 6) out.push({ must: "kinder", text: `בן/בת ${a}: גן עכשיו, כיתה א' בעוד ${6 - a === 0 ? "פחות משנה" : `${6 - a} שנים`}` });
    else if (a < 12) out.push({ must: "school", text: `בן/בת ${a}: בית ספר יסודי עכשיו, חטיבה בעוד ${12 - a} שנים` });
    else if (a < 18) out.push({ must: "school", text: `בן/בת ${a}: חטיבה / תיכון` });
  }
  return out;
}

export interface FitResult {
  score: number | null;
  parts: { id: Domain; label: string; weight: number; score?: number; contribution: number }[];
  musts: { id: MustId; label: string; state: MustState; note: string }[];
  verdict: "fits" | "check" | "fails";
}
export function computeFit(f: FitData, p: Prefs): FitResult {
  const measured = DOMAINS.filter((d) => f.scores[d.id] != null && p.weights[d.id] > 0);
  const total = measured.reduce((s, d) => s + p.weights[d.id], 0);
  const parts = DOMAINS.map((d) => {
    const sc = f.scores[d.id];
    return { id: d.id, label: d.label, weight: p.weights[d.id], score: sc, contribution: sc != null && total ? (p.weights[d.id] * sc) / total : 0 };
  });
  const allMusts = [...new Set([...p.musts, ...kidsNeeds(p.kids).map((k) => k.must)])];
  const musts = allMusts.map((id) => ({ id, label: MUSTS.find((m) => m.id === id)!.label, ...mustState(id, f) }));
  const score = total ? Math.round(parts.reduce((s, x) => s + x.contribution, 0)) : null;
  const verdict = musts.some((m) => m.state === "contradicts") ? "fails" : musts.some((m) => m.state === "unknown") ? "check" : "fits";
  return { score, parts, musts, verdict };
}
