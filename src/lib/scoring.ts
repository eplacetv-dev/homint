// מנוע הציון. שקוף ופשוט בכוונה: כל ציון ניתן להסביר ללקוח.
import type { Comparable, Finding, LayerId, Report, Severity, Target } from "./types";

export const LAYERS: { id: LayerId; code: string; title: string; weight: number; question: string }[] = [
  { id: "price", code: "L-01", title: "מחיר ושווי", weight: 0.22, question: "האם המחיר הוגן?" },
  { id: "planning", code: "L-02", title: "תכנון ובנייה", weight: 0.18, question: "מה ייבנה סביבי?" },
  { id: "legal", code: "L-03", title: "משפטי ורישום", weight: 0.16, question: "האם הנכס נקי?" },
  { id: "environment", code: "L-04", title: "סביבה ובריאות", weight: 0.11, question: "רעש, קרינה, סייסמי" },
  { id: "security", code: "L-05", title: "ביטחון ומיגון", weight: 0.11, question: "לאן רצים באזעקה?" },
  { id: "neighborhood", code: "L-06", title: "חיים בשכונה", weight: 0.1, question: "חינוך, תחבורה, חניה" },
  { id: "investment", code: "L-07", title: "השקעה ועתיד", weight: 0.12, question: "מה יהיה שווה בעוד 5 שנים?" },
];

const IMPACT: Record<Severity, number> = { ok: +1, positive: +7, info: 0, watch: -7, warning: -15, critical: -35 };

export function layerScore(findings: Finding[], base = 74): number {
  const s = findings.reduce((acc, f) => acc + IMPACT[f.severity], base);
  return Math.max(5, Math.min(97, Math.round(s)));
}

export function median(v: number[]): number {
  const s = [...v].sort((a, b) => a - b);
  if (!s.length) return 0;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** מחיר למ"ר חציוני מעסקאות השוואה, מנורמל לקומה ולתאריך כשיש */
export function medianPpsqm(comps: Comparable[]): number {
  return median(comps.map((c) => c.adjPpsqm ?? c.price / c.areaSqm));
}

const r10k = (n: number) => Math.round(n / 10_000) * 10_000;

export function priceAnalysis(t: Target, comps: Comparable[]) {
  const med = medianPpsqm(comps);
  if (!t.areaSqm || !med) return null;
  const fair = med * t.areaSqm;
  const asking = t.askingPrice;
  const gapPct = asking ? (asking - fair) / fair : 0;
  // ציון: 85 במחיר שוק, יורד ב-2.5 נק' לכל 1% מעל השוק, עולה עד 95 מתחת לשוק
  const score = Math.max(5, Math.min(95, Math.round(85 - gapPct * 250)));
  const fairRange = { low: r10k(fair * 0.96), high: r10k(fair * 1.04) };
  const a = asking ?? fair;
  const over = a > fair;
  const negotiation = over
    ? { opening: r10k(fair * 0.95), low: r10k(fair * 0.98), high: r10k(Math.min(a, fair * 1.01)), walkAway: r10k(Math.min(a, fair * 1.04)) }
    : { opening: r10k(a * 0.95), low: r10k(a * 0.97), high: r10k(a * 0.99), walkAway: r10k(a) };
  return { askingPpsqm: asking ? Math.round(asking / t.areaSqm) : 0, medianPpsqm: Math.round(med), fair: r10k(fair), fairRange, gapPct, score, negotiation };
}

export function overall(scores: Partial<Record<LayerId, number>>): number {
  let sum = 0, w = 0;
  for (const l of LAYERS) {
    const s = scores[l.id];
    if (s == null) continue;
    sum += s * l.weight;
    w += l.weight;
  }
  return w ? Math.round(sum / w) : 0;
}

export function verdictFor(score: number, hasCritical: boolean): { verdict: string; tone: Report["verdictTone"] } {
  if (hasCritical) return { verdict: "עצרו — יש ממצא חוסם שדורש בירור לפני כל התחייבות", tone: "stop" };
  if (score >= 80) return { verdict: "נכס חזק — מומלץ להתקדם", tone: "go" };
  if (score >= 68) return { verdict: "מומלץ להתקדם, עם מינוף למשא ומתן", tone: "go-negotiate" };
  if (score >= 55) return { verdict: "להתקדם בזהירות — יש סוגיות פתוחות", tone: "caution" };
  return { verdict: "סיכון גבוה — לא להתקדם לפני בירור", tone: "stop" };
}

export const scoreColor = (s: number) => (s >= 80 ? "var(--good)" : s >= 68 ? "var(--accent)" : s >= 55 ? "var(--warn)" : "var(--bad)");
