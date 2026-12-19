"use client";
import { useMemo, useState } from "react";
import { costBreakdown, MAX_LTV, nis, pct, PURPOSE_LABEL } from "@/lib/finance";
import type { MonthlyCosts, Purpose } from "@/lib/types";

const money = (s: string) => Number(s.replace(/\D/g, "")) || 0;
const fmt = (n: number) => (n ? n.toLocaleString("he-IL") : "");

export function CostCalculator({ defaultPrice, purpose: p0, equity: e0, income: i0, monthly, renovation = 0 }: {
  defaultPrice: number; purpose: Purpose; equity?: number; income?: number; monthly?: MonthlyCosts; renovation?: number;
}) {
  const [price, setPrice] = useState(defaultPrice);
  const [purpose, setPurpose] = useState<Purpose>(p0);
  const [equity, setEquity] = useState<number>(e0 ?? 0);
  const [income, setIncome] = useState<number>(i0 ?? 0);
  const [rate, setRate] = useState(4.7);
  const [years, setYears] = useState(25);
  const [broker, setBroker] = useState(true);
  const [reno, setReno] = useState(renovation);

  const c = useMemo(() => costBreakdown({
    price, purpose, equity: equity || undefined, monthlyIncome: income || undefined, annualRate: rate / 100, years, withBroker: broker, renovation: reno,
  }), [price, purpose, equity, income, rate, years, broker, reno]);

  const monthlyFixed = monthly ? monthly.arnona + monthly.vaad + monthly.insurance + monthly.maintenanceReserve : 0;
  const ratio = c.incomeRatio;
  const ratioState = ratio == null ? null : ratio <= 0.3 ? ["good", "✓", "נוח"] : ratio <= 0.4 ? ["warn", "!", "גבולי"] : ["bad", "✕", "מתוח מדי"];

  return (
    <div className="stack" style={{ "--gap": "18px" } as React.CSSProperties}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(180px, 100%), 1fr))", gap: 12 }}>
        <label className="field">מחיר הדירה (₪)<input className="input" inputMode="numeric" value={fmt(price)} onChange={(e) => setPrice(money(e.target.value))} /></label>
        <label className="field">הון עצמי זמין (₪)<input className="input" inputMode="numeric" placeholder={fmt(c.minEquity)} value={fmt(equity)} onChange={(e) => setEquity(money(e.target.value))} /></label>
        <label className="field">הכנסה נטו חודשית (₪)<input className="input" inputMode="numeric" placeholder="למשל 28,000" value={fmt(income)} onChange={(e) => setIncome(money(e.target.value))} /></label>
        <label className="field">שיפוץ צפוי (₪)<input className="input" inputMode="numeric" placeholder="0" value={fmt(reno)} onChange={(e) => setReno(money(e.target.value))} /></label>
        <label className="field">ריבית משוקללת: <b style={{ color: "var(--text)" }}>{rate.toFixed(1)}%</b><input type="range" min={2.5} max={7} step={0.1} value={rate} onChange={(e) => setRate(Number(e.target.value))} /></label>
        <label className="field">תקופה: <b style={{ color: "var(--text)" }}>{years} שנה</b><input type="range" min={10} max={30} step={1} value={years} onChange={(e) => setYears(Number(e.target.value))} /></label>
      </div>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div className="chips" role="group" aria-label="מטרת הרכישה">
          {(Object.keys(PURPOSE_LABEL) as Purpose[]).map((k) => (
            <button key={k} type="button" className="chip" aria-pressed={purpose === k} onClick={() => setPurpose(k)}>{PURPOSE_LABEL[k]}</button>
          ))}
        </div>
        <label className="toggle"><input type="checkbox" checked={broker} onChange={(e) => setBroker(e.target.checked)} /> דרך מתווך</label>
      </div>

      <div className="kpis">
        <div className="panel tight kpi"><span className="label">עלות כוללת</span><span className="value">{nis(c.totalCost)}</span><span className="hint">מחיר + {nis(c.closing)} נלוות</span></div>
        <div className="panel tight kpi"><span className="label">הון עצמי מינימלי</span><span className="value">{nis(c.minEquity)}</span><span className="hint">{pct(1 - MAX_LTV[purpose])} מהמחיר + כל הנלוות</span></div>
        <div className="panel tight kpi"><span className="label">החזר חודשי משוער</span><span className="value">{nis(c.payment)}</span><span className="hint">הלוואה {nis(c.loan)} · {years} שנה</span></div>
        <div className="panel tight kpi"><span className="label">החזר מתוך ההכנסה</span>
          {ratioState ? <span className={`value`} style={{ color: `var(--${ratioState[0]})` }}>{pct(ratio!)}</span> : <span className="value muted">—</span>}
          <span className="hint">{ratioState ? `${ratioState[1]} ${ratioState[2]} · מומלץ עד 30%` : `הכנסה מומלצת: ${nis(c.minIncomeFor35)}+`}</span>
        </div>
      </div>

      {(c.equityGap > 0 || !c.ltvOk) && equity > 0 && (
        <div className="verdict stop" role="alert" style={{ fontSize: 15 }}>
          <b style={{ color: "var(--bad)" }}>✕</b>
          <span>חסרים <b>{nis(c.equityGap)}</b> בהון העצמי. ל{PURPOSE_LABEL[purpose]} הבנק יממן עד {pct(MAX_LTV[purpose])} משווי הנכס, והעלויות הנלוות לא ממומנות. אפשרויות: הורדת מחיר, הלוואה משלימה, או עזרה מהמשפחה.</span>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))", gap: 14 }}>
        <div className="table-wrap">
          <table className="t">
            <caption className="sr-only">פירוט עלויות נלוות</caption>
            <thead><tr><th scope="col">עלות נלווית</th><th scope="col">סכום</th><th scope="col">הערה</th></tr></thead>
            <tbody>
              {c.lines.map((l) => (
                <tr key={l.key}><th scope="row" style={{ fontWeight: 500 }}>{l.label}</th><td className="num">{nis(l.amount)}</td><td className="muted" style={{ whiteSpace: "normal", fontSize: 13 }}>{l.note}</td></tr>
              ))}
              <tr><th scope="row">סה&quot;כ</th><td className="num"><b>{nis(c.closing)}</b></td><td className="muted" style={{ fontSize: 13 }}>{pct(c.closing / price, 1)} מהמחיר</td></tr>
            </tbody>
          </table>
        </div>
        <div className="stack" style={{ "--gap": "12px" } as React.CSSProperties}>
          <div className="panel tight stack" style={{ "--gap": "8px" } as React.CSSProperties}>
            <b>מס רכישה · {PURPOSE_LABEL[purpose]}</b>
            {c.tax.rows.map((r) => (
              <div key={r.from} className="row" style={{ justifyContent: "space-between", fontSize: 14 }}>
                <span className="soft">{nis(r.from)}–{nis(r.to)} · {pct(r.rate, 1)}</span><span className="num">{nis(r.tax)}</span>
              </div>
            ))}
            {purpose === "upgrade" && <span className="muted" style={{ fontSize: 13 }}>משפרי דיור ממוסים כדירה יחידה בתנאי שמוכרים את הדירה הקודמת תוך 18 חודשים.</span>}
          </div>
          <div className="panel tight stack" style={{ "--gap": "8px" } as React.CSSProperties}>
            <b>כמה זה יעלה כל חודש</b>
            <div className="row" style={{ justifyContent: "space-between", fontSize: 14 }}><span className="soft">משכנתא</span><span className="num">{nis(c.payment)}</span></div>
            {monthly && <>
              <div className="row" style={{ justifyContent: "space-between", fontSize: 14 }}><span className="soft">ארנונה</span><span className="num">{nis(monthly.arnona)}</span></div>
              <div className="row" style={{ justifyContent: "space-between", fontSize: 14 }}><span className="soft">ועד בית</span><span className="num">{nis(monthly.vaad)}</span></div>
              <div className="row" style={{ justifyContent: "space-between", fontSize: 14 }}><span className="soft">ביטוחים</span><span className="num">{nis(monthly.insurance)}</span></div>
              <div className="row" style={{ justifyContent: "space-between", fontSize: 14 }}><span className="soft">רזרבה לתחזוקה</span><span className="num">{nis(monthly.maintenanceReserve)}</span></div>
            </>}
            <div className="row" style={{ justifyContent: "space-between", borderTop: "1px solid var(--line)", paddingTop: 8 }}><b>סה&quot;כ לחודש</b><b className="num">{nis(c.payment + monthlyFixed)}</b></div>
            <span className="muted" style={{ fontSize: 13 }}>סך ריבית לאורך ההלוואה: כ-{nis(c.totalInterest)}.</span>
          </div>
        </div>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>מדרגות מס רכישה לפי רשות המסים (בתוקף מ-16.1.2025, הוקפאו עד 2028). מגבלות מימון לפי הוראות בנק ישראל. החישוב להמחשה ואינו ייעוץ פיננסי — אמתו עם יועץ משכנתאות.</p>
    </div>
  );
}
