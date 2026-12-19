"use client";
import { useMemo, useState } from "react";
import { costBreakdown, nis, pct } from "@/lib/finance";
import { cagrFrom5y, invest, sensitivity } from "@/lib/invest";
import type { Purpose } from "@/lib/types";

const money = (s: string) => Number(s.replace(/\D/g, "")) || 0;

/** F51 מבחני רגישות + F52 מחשבון משקיעים. כל תרחיש מחושב מחדש — הבסיס לא נדרס. */
export function Scenarios({ price, purpose, equity, income, renovation, monthlyFixed, fiveY, region }: {
  price: number; purpose: Purpose; equity?: number; income?: number; renovation?: number; monthlyFixed: number; fiveY?: number; region?: string;
}) {
  const base = { price, purpose, equity, monthlyIncome: income, withBroker: true, renovation };
  const rows = useMemo(() => sensitivity(base), [price, purpose, equity, income, renovation]); // eslint-disable-line react-hooks/exhaustive-deps
  const b = useMemo(() => costBreakdown(base), [price, purpose, equity, income, renovation]); // eslint-disable-line react-hooks/exhaustive-deps
  const cagr = cagrFrom5y(fiveY);
  const [rent, setRent] = useState("");
  const [vacancy, setVacancy] = useState(1);
  const [mgmt, setMgmt] = useState(0);
  const [appr, setAppr] = useState<number>(cagr != null ? Math.round(cagr * 1000) / 10 : 0);
  const [hold, setHold] = useState(10);
  const inv = useMemo(() => (money(rent) ? invest({
    price, equity: b.equity, loan: b.loan, rate: b.rate, years: b.years, closing: b.closing, rent: money(rent), vacancyMonths: vacancy,
    monthlyCosts: monthlyFixed, managementPct: mgmt / 100, appreciationPct: appr / 100, holdYears: hold, saleCostPct: 0.025,
  }) : null), [rent, vacancy, mgmt, appr, hold, price, b, monthlyFixed]);

  return (
    <div className="stack" style={{ "--gap": "18px" } as React.CSSProperties}>
      <div className="viz-card">
        <h3>מה קורה אם… · מבחני רגישות</h3>
        <p className="viz-sub">כל שורה מחושבת מחדש מהבסיס: הלוואה של {nis(b.loan)} בריבית קבועה לא צמודה של {pct(b.rate, 1)} ל-{b.years} שנה (לוח שפיצר). מסלול משכנתא אמיתי מורכב מכמה מסלולים — זה מבחן כיוון, לא הצעת בנק.</p>
        <div className="cmp-wrap"><table className="t scen">
          <caption className="sr-only">מבחני רגישות להחזר החודשי</caption>
          <thead><tr><th scope="col">תרחיש</th><th scope="col">הלוואה</th><th scope="col">החזר חודשי</th><th scope="col">שינוי</th>{income ? <th scope="col">מההכנסה</th> : null}</tr></thead>
          <tbody>{rows.map((s) => (
            <tr key={s.id} className={s.id === "base" ? "base" : ""}>
              <th scope="row">{s.label}</th><td className="num">{nis(s.loan)}</td><td className="num"><b>{nis(s.payment)}</b></td>
              <td className="num" style={{ color: s.delta > 0 ? "var(--bad)" : s.delta < 0 ? "var(--good)" : undefined }}>{s.id === "base" ? "—" : `${s.delta > 0 ? "+" : ""}${s.delta.toLocaleString("he-IL")} ₪`}</td>
              {income ? <td className="num" style={{ color: (s.ratio ?? 0) > 0.4 ? "var(--bad)" : (s.ratio ?? 0) > 0.33 ? "var(--warn)" : undefined }}>{s.ratio != null ? pct(s.ratio) : "—"}</td> : null}
            </tr>
          ))}</tbody>
        </table></div>
        {!income && <p className="muted" style={{ fontSize: 13 }}>הזינו הכנסה בטופס הסריקה כדי לראות איזה חלק מההכנסה ההחזר תופס (הבנקים מגבילים לרוב ל-40%).</p>}
      </div>

      <details className="acc" open={purpose === "investment"}>
        <summary><b>מחשבון משקיעים · תשואה, תזרים ו-IRR</b><span className="muted" style={{ fontSize: 13 }}>שכירות שאתם מזינים — לא הערכה שלנו</span></summary>
        <div className="acc-body stack" style={{ "--gap": "14px" } as React.CSSProperties}>
          <div className="inv-grid">
            <label className="field">שכר דירה חודשי (₪)<input className="input" inputMode="numeric" placeholder="לפי מודעות דומות באזור" value={rent} onChange={(e) => setRent(e.target.value.replace(/\D/g, "") ? Number(e.target.value.replace(/\D/g, "")).toLocaleString("he-IL") : "")} /></label>
            <label className="field">חודשים ריקים בשנה<input className="input" inputMode="numeric" value={vacancy} onChange={(e) => setVacancy(Math.min(12, Number(e.target.value.replace(/\D/g, "")) || 0))} /></label>
            <label className="field">דמי ניהול (% מהשכירות)<input className="input" inputMode="numeric" value={mgmt} onChange={(e) => setMgmt(Math.min(30, Number(e.target.value.replace(/\D/g, "")) || 0))} /></label>
            <label className="field">עליית ערך שנתית (%)
              <span className="row" style={{ "--gap": "6px" } as React.CSSProperties}>
                <input className="input" inputMode="decimal" value={appr} onChange={(e) => setAppr(Number(e.target.value.replace(/[^\d.-]/g, "")) || 0)} style={{ flex: 1 }} />
                <button type="button" className="chip" onClick={() => setAppr(0)}>איפוס</button>
              </span>
            </label>
            <label className="field">שנות החזקה<input className="input" inputMode="numeric" value={hold} onChange={(e) => setHold(Math.max(1, Math.min(30, Number(e.target.value.replace(/\D/g, "")) || 1)))} /></label>
          </div>
          {cagr != null && <p className="muted" style={{ fontSize: 13 }}>ברירת המחדל לעליית ערך: {pct(cagr, 1)} בשנה — הקצב הממוצע של מדד מחירי הדירות של הלמ&quot;ס ב{region ?? "מחוז"} בחמש השנים האחרונות. זו הנחה, לא תחזית.</p>}
          {inv ? (
            <>
              <div className="tiles">
                {[
                  ["תשואה ברוטו", pct(inv.grossYield, 1)],
                  ["תשואה נטו (על מחיר + עלויות)", pct(inv.netYield, 1)],
                  ["תזרים חודשי אחרי משכנתא", `${inv.cashFlowMonth >= 0 ? "" : "−"}${nis(Math.abs(inv.cashFlowMonth))}`],
                  ["תשואה על ההון (שנה)", pct(inv.cashOnCash, 1)],
                  [`IRR ל-${hold} שנים`, inv.irr != null ? pct(inv.irr, 1) : "לא מוצג"],
                  ["שווי במכירה (הנחה)", nis(inv.salePrice)],
                ].map(([k, v]) => <div key={k} className="tile"><span className="muted" style={{ fontSize: 13 }}>{k}</span><span className="n" style={{ fontSize: 22 }}>{v}</span></div>)}
              </div>
              {inv.irrNote && <p className="muted" style={{ fontSize: 13 }}>{inv.irrNote}</p>}
              <p className="muted" style={{ fontSize: 13 }}>ההון שהושקע: {nis(b.equity)} (כולל עלויות רכישה). במכירה: 2.5% עלויות, יתרת משכנתא {nis(inv.balanceAtSale)}. לא כולל מס שבח, מס על שכירות ושינויי ריבית — לבדוק עם רואה חשבון.</p>
            </>
          ) : <p className="soft" style={{ fontSize: 14 }}>הזינו שכר דירה כדי לחשב תשואה ותזרים.</p>}
        </div>
      </details>
    </div>
  );
}
