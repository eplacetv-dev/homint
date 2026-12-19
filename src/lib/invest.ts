// F51/F52 — מבחני רגישות ומחשבון משקיעים. טהור, בלי שרת.
import { costBreakdown, monthlyPayment, type CostInputs } from "./finance";

export interface Scenario { id: string; label: string; loan: number; payment: number; ratio?: number; totalInterest: number; delta: number }

/** כל תרחיש מחושב מחדש מהבסיס — הבסיס עצמו לא משתנה */
export function sensitivity(base: CostInputs & { renovation?: number }): Scenario[] {
  const b = costBreakdown(base);
  const rate = b.rate, years = b.years;
  const row = (id: string, label: string, loan: number, r = rate, y = years, income = base.monthlyIncome): Scenario => {
    const payment = Math.round(monthlyPayment(loan, r, y));
    return { id, label, loan: Math.round(loan), payment, ratio: income ? payment / income : undefined, totalInterest: Math.round(payment * y * 12 - loan), delta: payment - b.payment };
  };
  const reno = base.renovation ?? 0;
  const lower = costBreakdown({ ...base, price: base.price * 0.95, equity: b.equity });
  return [
    row("base", "הבסיס", b.loan),
    row("rate1", "ריבית +1%", b.loan, rate + 0.01),
    row("rate2", "ריבית +2%", b.loan, rate + 0.02),
    row("years30", "פריסה ל-30 שנה", b.loan, rate, 30),
    row("price5", "מחיר נמוך ב-5% (אחרי מו\"מ)", lower.loan),
    row("equity", "100 אלף ₪ פחות הון עצמי", b.loan + 100_000),
    row("reno", reno ? "חריגה של 50% בשיפוץ" : "שיפוץ לא צפוי של 100 אלף ₪", b.loan + (reno ? reno * 0.5 : 100_000)),
    row("income", "ירידה של 20% בהכנסה", b.loan, rate, years, base.monthlyIncome ? base.monthlyIncome * 0.8 : undefined),
  ];
}

/** יתרת הלוואה אחרי k חודשים (שפיצר, ריבית קבועה לא צמודה) */
export function balanceAfter(loan: number, annualRate: number, years: number, k: number) {
  const r = annualRate / 12, n = years * 12, p = monthlyPayment(loan, annualRate, years);
  if (r === 0) return Math.max(0, loan - p * k);
  return Math.max(0, loan * Math.pow(1 + r, k) - p * ((Math.pow(1 + r, k) - 1) / r));
}

export interface InvestInputs {
  price: number; equity: number; loan: number; rate: number; years: number; closing: number;
  rent: number; vacancyMonths: number; monthlyCosts: number; managementPct: number;
  appreciationPct: number; holdYears: number; saleCostPct: number;
}
export interface InvestResult {
  grossYield: number; netYield: number; noiYear: number; cashFlowMonth: number; cashOnCash: number;
  salePrice: number; balanceAtSale: number; profit: number; irr: number | null; irrNote?: string; flows: number[];
}

/** IRR בחיתוך בינארי — מחזיר null כשאין פתרון יחיד (יותר משינוי סימן אחד בתזרים) */
export function irr(flows: number[]): { value: number | null; note?: string } {
  const signs = flows.filter((f) => f !== 0).map(Math.sign);
  const changes = signs.slice(1).filter((s, i) => s !== signs[i]).length;
  if (changes === 0) return { value: null, note: "אין השקעה או אין תשואה — אין תשואה פנימית" };
  if (changes > 1) return { value: null, note: "התזרים מחליף סימן יותר מפעם אחת — אין תשואה פנימית יחידה, לכן לא מוצג מספר" };
  const npv = (r: number) => flows.reduce((s, f, t) => s + f / Math.pow(1 + r, t), 0);
  let lo = -0.99, hi = 1;
  if (npv(lo) * npv(hi) > 0) return { value: null, note: "לא נמצא פתרון בטווח סביר" };
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (npv(lo) * npv(mid) <= 0) hi = mid; else lo = mid; }
  return { value: (lo + hi) / 2 };
}

export function invest(i: InvestInputs): InvestResult {
  const occupied = Math.max(0, 12 - i.vacancyMonths);
  const rentYear = i.rent * occupied;
  const opex = i.monthlyCosts * 12 + rentYear * i.managementPct;
  const noiYear = rentYear - opex;
  const payment = monthlyPayment(i.loan, i.rate, i.years);
  const cashFlowYear = noiYear - payment * 12;
  const invested = i.equity; // ההון העצמי כבר כולל את עלויות הרכישה (costBreakdown)
  const salePrice = i.price * Math.pow(1 + i.appreciationPct, i.holdYears);
  const balanceAtSale = balanceAfter(i.loan, i.rate, i.years, i.holdYears * 12);
  const saleNet = salePrice * (1 - i.saleCostPct) - balanceAtSale;
  const flows = [-invested, ...Array.from({ length: i.holdYears }, (_, k) => cashFlowYear + (k === i.holdYears - 1 ? saleNet : 0))];
  const r = irr(flows);
  return {
    grossYield: (i.rent * 12) / i.price, netYield: noiYear / (i.price + i.closing), noiYear,
    cashFlowMonth: cashFlowYear / 12, cashOnCash: invested ? cashFlowYear / invested : 0,
    salePrice, balanceAtSale, profit: flows.reduce((s, f) => s + f, 0), irr: r.value, irrNote: r.note, flows,
  };
}

/** קצב שנתי ממוצע משינוי של 5 שנים (מדד הלמ"ס) */
export const cagrFrom5y = (fiveYPct?: number) => (fiveYPct == null ? undefined : Math.pow(1 + fiveYPct / 100, 1 / 5) - 1);
