"use client";
// עסקאות השוואה ופרטי נכס: הדבקה מ-nadlan.gov.il (או אקסל), תצוגה מקדימה, ובניית התדריך מחדש עם ניתוח מחיר אמיתי.
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { parseComps, type ParsedComp } from "@/lib/comps-parse";

type Target = { askingPrice?: number; areaSqm?: number; rooms?: number; floor?: number; totalFloors?: number; buildYear?: number; parking?: boolean; elevator?: boolean };
const fmt = (n: number) => n.toLocaleString("he-IL");
const toNum = (s: string) => { const n = Number(String(s).replace(/[^\d.-]/g, "")); return s.trim() && Number.isFinite(n) ? n : undefined; };

export function CompsEditor({ reportId, address, city, target, existing }: {
  reportId: string; address: string; city: string; target: Target;
  existing: ParsedComp[];
}) {
  const router = useRouter();
  const [rows, setRows] = useState<ParsedComp[]>(existing);
  const [paste, setPaste] = useState("");
  const [manual, setManual] = useState({ address: "", date: "", rooms: "", areaSqm: "", floor: "", price: "" });
  const [t, setT] = useState({
    askingPrice: target.askingPrice ? String(target.askingPrice) : "", areaSqm: target.areaSqm ? String(target.areaSqm) : "",
    rooms: target.rooms ? String(target.rooms) : "", floor: target.floor != null ? String(target.floor) : "",
    totalFloors: target.totalFloors ? String(target.totalFloors) : "", buildYear: target.buildYear ? String(target.buildYear) : "",
    parking: target.parking == null ? "" : target.parking ? "1" : "0", elevator: target.elevator == null ? "" : target.elevator ? "1" : "0",
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const preview = useMemo(() => (paste.trim() ? parseComps(paste) : []), [paste]);
  const street = address.replace(/\s*\d+[א-ת]?\s*$/, "").trim();

  function addPasted() {
    if (!preview.length) { setMsg({ ok: false, text: "לא זיהינו עסקאות. ודאו שיש לכל שורה מחיר ושטח (העתיקו את הטבלה כולל שורת הכותרת)." }); return; }
    setRows((r) => [...r, ...preview].slice(0, 60)); setPaste(""); setMsg({ ok: true, text: `נוספו ${preview.length} עסקאות. לחצו "עדכון התדריך" כדי לחשב.` });
  }
  function addManual() {
    const price = toNum(manual.price), areaSqm = toNum(manual.areaSqm);
    if (!price || !areaSqm) { setMsg({ ok: false, text: "לעסקה ידנית נדרשים לפחות מחיר ושטח." }); return; }
    const d = manual.date.match(/^(\d{4})-(\d{2})/) ? manual.date.slice(0, 7) : undefined;
    setRows((r) => [...r, { price, areaSqm, rooms: toNum(manual.rooms), floor: toNum(manual.floor), date: d, address: manual.address || undefined }]);
    setManual({ address: "", date: "", rooms: "", areaSqm: "", floor: "", price: "" }); setMsg(null);
  }

  async function submit() {
    setBusy(true); setMsg(null);
    const bool = (v: string) => (v === "" ? undefined : v === "1");
    const body = {
      comps: rows.map((c) => ({ ...c, floor: c.floor != null ? Math.round(c.floor) : undefined })),
      askingPrice: toNum(t.askingPrice), areaSqm: toNum(t.areaSqm), rooms: toNum(t.rooms), floor: toNum(t.floor),
      totalFloors: toNum(t.totalFloors), buildYear: toNum(t.buildYear), parking: bool(t.parking), elevator: bool(t.elevator),
    };
    try {
      const res = await fetch(`/api/reports/${reportId}/update`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? "העדכון נכשל");
      setMsg({ ok: true, text: `התדריך עודכן · ציון כולל ${j.overallScore}` });
      router.refresh();
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  }

  const F = ({ k, label, ph, w }: { k: keyof typeof t; label: string; ph?: string; w?: number }) => (
    <label className="stack" style={{ "--gap": "4px", flex: `1 1 ${w ?? 120}px` } as React.CSSProperties}>
      <span className="muted" style={{ fontSize: 13 }}>{label}</span>
      <input className="input" inputMode="numeric" value={t[k]} placeholder={ph} onChange={(e) => setT({ ...t, [k]: e.target.value })} style={{ padding: "10px 12px" }} />
    </label>
  );
  const Sel = ({ k, label }: { k: "parking" | "elevator"; label: string }) => (
    <label className="stack" style={{ "--gap": "4px", flex: "1 1 110px" } as React.CSSProperties}>
      <span className="muted" style={{ fontSize: 13 }}>{label}</span>
      <select className="select" value={t[k]} onChange={(e) => setT({ ...t, [k]: e.target.value })} style={{ padding: "10px 12px" }}>
        <option value="">לא ידוע</option><option value="1">יש</option><option value="0">אין</option>
      </select>
    </label>
  );

  return (
    <div className="stack no-print" style={{ "--gap": "16px" } as React.CSSProperties}>
      <ol className="soft" style={{ margin: 0, paddingInlineStart: 22, lineHeight: 1.9, fontSize: 15 }}>
        <li>פתחו את <a href="https://www.nadlan.gov.il/" target="_blank" rel="noopener noreferrer">nadlan.gov.il ↗</a> (האתר הרשמי של רשות המסים לעסקאות נדל&quot;ן) וחפשו <b>{street ? `${street}, ${city}` : city}</b>.</li>
        <li>סמנו את טבלת העסקאות (כולל שורת הכותרת), העתיקו (Ctrl+C) והדביקו כאן. עובד גם מאקסל או מגוגל שיטס.</li>
        <li>בחרו 4–10 עסקאות דומות מהשנתיים האחרונות, באותו רחוב או ברחובות סמוכים.</li>
      </ol>
      <p className="muted" style={{ fontSize: 13 }}>למה הדבקה ולא שליפה אוטומטית? מאגר העסקאות של רשות המסים מוגן ב-reCAPTCHA ואינו פתוח לשליפה ממוחשבת. ההדבקה לוקחת דקה, והחישוב נעשה על עסקאות אמת שבחרתם.</p>

      <textarea className="input" rows={5} value={paste} onChange={(e) => setPaste(e.target.value)} aria-label="הדבקת טבלת עסקאות"
        placeholder={"כתובת\tחדרים\tקומה\tשטח\tתאריך\tמחיר\nביאליק 20\t4\t3\t95\t12.03.2025\t3,350,000"} style={{ fontFamily: "inherit", fontSize: 14, direction: "rtl" }} />
      {preview.length > 0 && <div className="muted" style={{ fontSize: 14 }}>זוהו {preview.length} עסקאות בטקסט שהודבק.</div>}
      <div className="row" style={{ "--gap": "8px" } as React.CSSProperties}>
        <button className="btn sm" onClick={addPasted} disabled={!paste.trim()}>הוספת העסקאות שהודבקו</button>
        <details>
          <summary className="btn ghost sm" style={{ listStyle: "none" }}>+ הוספה ידנית</summary>
          <div className="row" style={{ "--gap": "8px", marginTop: 10, flexWrap: "wrap" } as React.CSSProperties}>
            {([["address", "כתובת", 160], ["date", "חודש (2025-03)", 120], ["rooms", "חדרים", 70], ["areaSqm", "מ\"ר", 70], ["floor", "קומה", 70], ["price", "מחיר ₪", 120]] as const).map(([k, ph, w]) => (
              <input key={k} className="input" placeholder={ph} aria-label={ph} value={manual[k]} onChange={(e) => setManual({ ...manual, [k]: e.target.value })} style={{ padding: "8px 10px", width: w }} />
            ))}
            <button className="btn ghost sm" onClick={addManual}>הוספה</button>
          </div>
        </details>
      </div>

      {rows.length > 0 && (
        <div className="table-wrap">
          <table className="t">
            <caption className="sr-only">עסקאות השוואה שנבחרו</caption>
            <thead><tr><th scope="col">כתובת</th><th scope="col">מועד</th><th scope="col">חד׳</th><th scope="col">מ&quot;ר</th><th scope="col">קומה</th><th scope="col">מחיר</th><th scope="col">למ&quot;ר</th><th scope="col"><span className="sr-only">הסרה</span></th></tr></thead>
            <tbody>{rows.map((c, i) => (
              <tr key={i}>
                <th scope="row" style={{ fontWeight: 500 }}>{c.address ?? "—"}</th><td>{c.date ?? "—"}</td><td>{c.rooms ?? "—"}</td><td>{c.areaSqm}</td><td>{c.floor ?? "—"}</td>
                <td className="num">{fmt(c.price)} ₪</td><td className="num">{fmt(Math.round(c.price / c.areaSqm))} ₪</td>
                <td><button className="btn ghost sm" style={{ padding: "4px 10px" }} aria-label={`הסרת ${c.address ?? "עסקה"}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}>✕</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}

      <div className="panel tight stack" style={{ "--gap": "10px" } as React.CSSProperties}>
        <b>פרטי הנכס שלכם</b>
        <span className="muted" style={{ fontSize: 13 }}>משמשים לנרמול העסקאות, להשוואה למחיר המבוקש ולבדיקות לפי שנת בנייה (ממ&quot;ד, תקן רעידות אדמה).</span>
        <div className="row" style={{ "--gap": "10px", flexWrap: "wrap", alignItems: "flex-end" } as React.CSSProperties}>
          {F({ k: "askingPrice", label: "מחיר מבוקש ₪", ph: "לדוגמה 3,200,000", w: 150 })}
          {F({ k: "areaSqm", label: 'שטח מ"ר', ph: "לדוגמה 90", w: 80 })}
          {F({ k: "rooms", label: "חדרים", ph: "לדוגמה 4", w: 70 })}
          {F({ k: "floor", label: "קומה", ph: "לדוגמה 3", w: 70 })}
          {F({ k: "totalFloors", label: "קומות בבניין", ph: "לדוגמה 4", w: 90 })}
          {F({ k: "buildYear", label: "שנת בנייה", ph: "לדוגמה 1975", w: 90 })}
          {Sel({ k: "parking", label: "חניה" })}
          {Sel({ k: "elevator", label: "מעלית" })}
        </div>
      </div>

      <div className="row" style={{ "--gap": "12px", alignItems: "center" } as React.CSSProperties}>
        <button className="btn" onClick={submit} disabled={busy}>{busy ? "מחשב מחדש…" : `עדכון התדריך${rows.length ? ` · ${rows.length} עסקאות` : ""}`}</button>
        {rows.length === 1 && <span className="muted" style={{ fontSize: 14 }}>לניתוח מחיר נדרשות לפחות 2 עסקאות.</span>}
        {msg && <span role="status" style={{ color: msg.ok ? "var(--good)" : "var(--bad)", fontSize: 15 }}>{msg.text}</span>}
      </div>
    </div>
  );
}
