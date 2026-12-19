// חישובי עלות רכישה ומימון. פונקציות טהורות — רצות גם בשרת וגם במחשבון בדפדפן.
// הערכים מעודכנים לשנת 2026 ככל הידוע לנו; יש לאמת מול רשות המסים ובנק ישראל לפני חתימה.
import type { Purpose } from "./types";

export const VAT = 0.18;

/** מדרגות מס רכישה — בתוקף מ-16.1.2025, הוקפאו עד 15.1.2028 (חוק ההסדרים). */
export const PURCHASE_TAX_BRACKETS: Record<"single" | "additional", { upTo: number; rate: number }[]> = {
  single: [
    { upTo: 1_978_745, rate: 0 },
    { upTo: 2_347_040, rate: 0.035 },
    { upTo: 6_055_070, rate: 0.05 },
    { upTo: 20_183_565, rate: 0.08 },
    { upTo: Infinity, rate: 0.1 },
  ],
  additional: [
    { upTo: 6_055_070, rate: 0.08 },
    { upTo: Infinity, rate: 0.1 },
  ],
};

export function purchaseTax(price: number, purpose: Purpose) {
  // משפר דיור שמוכר את דירתו הקודמת תוך 18 חודשים ממוסה כדירה יחידה
  const table = PURCHASE_TAX_BRACKETS[purpose === "investment" ? "additional" : "single"];
  let prev = 0, total = 0;
  const rows: { from: number; to: number; rate: number; tax: number }[] = [];
  for (const b of table) {
    if (price <= prev) break;
    const slice = Math.min(price, b.upTo) - prev;
    const tax = slice * b.rate;
    rows.push({ from: prev, to: Math.min(price, b.upTo), rate: b.rate, tax });
    total += tax;
    prev = b.upTo;
  }
  return { total: Math.round(total), rows };
}

/** מימון מקסימלי לפי הוראות בנק ישראל */
export const MAX_LTV: Record<Purpose, number> = { residence: 0.75, upgrade: 0.7, investment: 0.5 };
export const PURPOSE_LABEL: Record<Purpose, string> = {
  residence: "דירה ראשונה / יחידה",
  upgrade: "משפרי דיור",
  investment: "דירה להשקעה",
};

export function monthlyPayment(principal: number, annualRate: number, years: number) {
  if (principal <= 0) return 0;
  const r = annualRate / 12, n = years * 12;
  if (r === 0) return principal / n;
  return (principal * r) / (1 - Math.pow(1 + r, -n));
}

export interface CostInputs {
  price: number;
  purpose: Purpose;
  equity?: number;
  monthlyIncome?: number;
  annualRate?: number;     // ריבית משוקללת
  years?: number;
  withBroker?: boolean;
  renovation?: number;
}

export interface CostLine { key: string; label: string; amount: number; note: string }

export function costBreakdown(i: CostInputs) {
  const tax = purchaseTax(i.price, i.purpose);
  const lawyer = Math.round(i.price * 0.005 * (1 + VAT));
  const broker = i.withBroker ? Math.round(i.price * 0.02 * (1 + VAT)) : 0;
  const lines: CostLine[] = [
    { key: "tax", label: "מס רכישה", amount: tax.total, note: i.purpose === "investment" ? "דירה נוספת: 8% מהשקל הראשון" : "דירה יחידה: פטור עד 1,978,745 ₪" },
    { key: "lawyer", label: "עורך דין", amount: lawyer, note: "כ-0.5% + מע\"מ; ניתן לסגור מחיר קבוע" },
    { key: "broker", label: "תיווך", amount: broker, note: i.withBroker ? "2% + מע\"מ — נתון למשא ומתן" : "ללא תיווך" },
    { key: "appraiser", label: "שמאי", amount: 2_500, note: "חובה לבנק לצורך משכנתא" },
    { key: "inspection", label: "בדק בית", amount: 2_500, note: "מומלץ לפני חתימה, במיוחד בבניין ישן" },
    { key: "mortgage", label: "יועץ משכנתאות ופתיחת תיק", amount: 7_500, note: "יועץ טוב חוסך לרוב יותר ממה שהוא עולה" },
    { key: "moving", label: "הובלה ושונות", amount: 6_000, note: "הובלה, רישום, אגרות" },
  ];
  if (i.renovation) lines.push({ key: "renovation", label: "שיפוץ צפוי", amount: i.renovation, note: "לפי גיל הבניין ומצב הדירה" });
  const closing = lines.reduce((s, l) => s + l.amount, 0);
  const totalCost = i.price + closing;

  const maxLtv = MAX_LTV[i.purpose];
  const minEquity = Math.round(i.price * (1 - maxLtv) + closing);
  const equity = i.equity ?? minEquity;
  const loan = Math.max(0, totalCost - equity);
  const ltv = loan / i.price;
  const rate = i.annualRate ?? 0.047;
  const years = i.years ?? 25;
  const payment = Math.round(monthlyPayment(loan, rate, years));
  const totalInterest = Math.round(payment * years * 12 - loan);
  const incomeRatio = i.monthlyIncome ? payment / i.monthlyIncome : undefined;

  return {
    lines, closing, totalCost, tax,
    maxLtv, minEquity, equity, equityGap: Math.max(0, minEquity - equity),
    loan, ltv, ltvOk: ltv <= maxLtv + 1e-9, rate, years, payment, totalInterest,
    incomeRatio, minIncomeFor35: Math.round(payment / 0.35),
  };
}

export const nis = (n: number) => `${Math.round(n).toLocaleString("he-IL")} ₪`;
export const nisShort = (n: number) =>
  Math.abs(n) >= 1_000_000 ? `${(n / 1_000_000).toLocaleString("he-IL", { maximumFractionDigits: 2 })} מ' ₪` : `${Math.round(n / 1000).toLocaleString("he-IL")} א' ₪`;
export const pct = (x: number, digits = 0) => `${(x * 100).toLocaleString("he-IL", { maximumFractionDigits: digits })}%`;
