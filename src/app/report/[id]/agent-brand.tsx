"use client";
// ייצוא PDF ממותג: עמוד שער עם פרטי הסוכן/המשרד והלקוח, נשמר בדפדפן (localStorage) ומודפס דרך מנוע ההדפסה של הדפדפן.
import { useEffect, useRef, useState } from "react";

export interface AgentBrand { name?: string; agency?: string; phone?: string; email?: string; license?: string; client?: string; logo?: string; note?: string }
const KEY = "homint_agent";
const EVT = "homint-agent-change";

function load(): AgentBrand {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; }
}
function useBrand(): [AgentBrand, (b: AgentBrand) => void] {
  const [b, setB] = useState<AgentBrand>({});
  useEffect(() => {
    setB(load());
    const on = () => setB(load());
    window.addEventListener(EVT, on);
    return () => window.removeEventListener(EVT, on);
  }, []);
  return [b, (n: AgentBrand) => { localStorage.setItem(KEY, JSON.stringify(n)); window.dispatchEvent(new Event(EVT)); }];
}

/** פותח את כל האקורדיונים, קובע שם קובץ ומדפיס; משחזר אחרי ההדפסה */
export function exportPdf(filename: string) {
  const closed = Array.from(document.querySelectorAll("details:not([open])")) as HTMLDetailsElement[];
  closed.forEach((d) => (d.open = true));
  const prevTitle = document.title;
  document.title = filename;
  const restore = () => { closed.forEach((d) => (d.open = false)); document.title = prevTitle; window.removeEventListener("afterprint", restore); };
  window.addEventListener("afterprint", restore);
  setTimeout(() => window.print(), 60);
}

export function PdfActions({ filename }: { filename: string }) {
  const [open, setOpen] = useState(false);
  const [b] = useBrand();
  return (
    <>
      <button className="btn sm" onClick={() => exportPdf(b.client ? `${filename} · ${b.client}` : filename)} title="שמירה כ-PDF: בחלון ההדפסה בחרו 'שמירה כ-PDF'">⤓ הורדת PDF</button>
      <button className="btn ghost sm" onClick={() => setOpen(true)} aria-haspopup="dialog">{b.name || b.agency ? "✎ מיתוג" : "★ מיתוג סוכן"}</button>
      {open && <BrandDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function BrandDialog({ onClose }: { onClose: () => void }) {
  const [saved, save] = useBrand();
  const [b, setB] = useState<AgentBrand>(saved);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { setB(load()); ref.current?.showModal(); }, []);
  const set = (k: keyof AgentBrand) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setB({ ...b, [k]: e.target.value });

  function onLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 600_000) { alert("הלוגו גדול מדי (עד 600KB)"); return; }
    const r = new FileReader();
    r.onload = () => setB((x) => ({ ...x, logo: String(r.result) }));
    r.readAsDataURL(f);
  }
  const fields: [keyof AgentBrand, string, string][] = [
    ["name", "שם הסוכן/ית", "דנה לוי"], ["agency", "משרד / סוכנות", "לוי נכסים"], ["phone", "טלפון", "050-0000000"],
    ["email", "אימייל", "dana@example.co.il"], ["license", "מס' רישיון תיווך", "123456"], ["client", "הוכן עבור (לקוח)", "משפחת כהן"],
  ];
  return (
    <dialog ref={ref} className="brand-dialog" onClose={onClose} aria-labelledby="brand-h">
      <form method="dialog" className="stack" style={{ "--gap": "14px" } as React.CSSProperties} onSubmit={() => save(b)}>
        <h2 id="brand-h" style={{ fontSize: 22 }}>מיתוג סוכן לייצוא PDF</h2>
        <p className="soft" style={{ fontSize: 14 }}>הפרטים יופיעו בעמוד השער ובתחתית כל עמוד ב-PDF. נשמרים רק בדפדפן הזה ומשמשים לכל התדריכים שתייצאו.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))", gap: 10 }}>
          {fields.map(([k, l, ph]) => (
            <label key={k} className="stack" style={{ "--gap": "4px" } as React.CSSProperties}>
              <span className="muted" style={{ fontSize: 13 }}>{l}</span>
              <input className="input" value={b[k] ?? ""} placeholder={ph} onChange={set(k)} style={{ padding: "10px 12px" }} />
            </label>
          ))}
        </div>
        <label className="stack" style={{ "--gap": "4px" } as React.CSSProperties}>
          <span className="muted" style={{ fontSize: 13 }}>הערה אישית ללקוח (אופציונלי, מופיעה בשער)</span>
          <textarea className="input" rows={2} value={b.note ?? ""} onChange={set("note")} placeholder="ריכזתי עבורכם את כל מה שבדקנו על הנכס. אשמח לעבור על זה יחד." />
        </label>
        <div className="row" style={{ "--gap": "12px", alignItems: "center" } as React.CSSProperties}>
          {b.logo && <img src={b.logo} alt="לוגו" style={{ height: 44, maxWidth: 140, objectFit: "contain", background: "#fff", borderRadius: 8, padding: 4 }} />}
          <label className="btn ghost sm" style={{ cursor: "pointer" }}>{b.logo ? "החלפת לוגו" : "העלאת לוגו"}<input type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" onChange={onLogo} hidden /></label>
          {b.logo && <button type="button" className="btn ghost sm" onClick={() => setB({ ...b, logo: undefined })}>הסרה</button>}
        </div>
        <div className="row" style={{ "--gap": "8px", justifyContent: "flex-end" } as React.CSSProperties}>
          <button type="button" className="btn ghost sm" onClick={() => { save({}); setB({}); }}>ניקוי</button>
          <button type="button" className="btn ghost sm" onClick={() => ref.current?.close()}>ביטול</button>
          <button type="submit" className="btn sm">שמירה</button>
        </div>
      </form>
    </dialog>
  );
}

/** עמוד שער ושורת תחתית — מוצגים רק בהדפסה / PDF */
export function PrintCover({ address, city, score, verdict, reportId, date, facts, counts }: {
  address: string; city: string; score: number; verdict: string; reportId: string; date: string; facts: string; counts: { issues: number; attention: number; ok: number };
}) {
  const [b] = useBrand();
  const branded = !!(b.name || b.agency || b.logo);
  const contact = [b.phone, b.email, b.license && `רישיון ${b.license}`].filter(Boolean).join(" · ");
  return (
    <>
      <section className="print-only print-cover" aria-hidden="true">
        <div className="pc-top">
          {branded ? (
            <div className="pc-agent">
              {b.logo && <img src={b.logo} alt="" />}
              <div><b>{b.agency || b.name}</b>{b.agency && b.name && <span>{b.name}</span>}{contact && <span>{contact}</span>}</div>
            </div>
          ) : <b className="pc-logo">הומינט</b>}
          <span className="pc-id">תדריך {reportId.slice(0, 8).toUpperCase()} · {date}</span>
        </div>
        <div className="pc-main">
          <span className="pc-kicker">תדריך נכס לפני קנייה</span>
          <h1>{address}</h1>
          <div className="pc-city">{city}</div>
          {facts && <div className="pc-facts">{facts}</div>}
          {b.client && <div className="pc-client">הוכן עבור: <b>{b.client}</b></div>}
          <div className="pc-score">
            <div className="pc-ring"><b>{score}</b><span>/100</span></div>
            <div><span>ההמלצה</span><b>{verdict}</b><span>{counts.issues} בעיות · {counts.attention} לתשומת לב · {counts.ok} תקין</span></div>
          </div>
          {b.note && <p className="pc-note">{b.note}{b.name ? ` — ${b.name}` : ""}</p>}
        </div>
        <div className="pc-foot">
          המידע נאסף ממאגרים ממשלתיים פתוחים (מינהל התכנון, data.gov.il, GovMap, פיקוד העורף) ומעסקאות שהוזנו מרשות המסים. התדריך אינו שומה, חוות דעת משפטית או בדיקה הנדסית.
          {branded && <> · הופק באמצעות הומינט</>}
        </div>
      </section>
      {branded && <div className="print-only print-footer" aria-hidden="true">{b.agency || b.name}{contact ? ` · ${contact}` : ""}</div>}
    </>
  );
}
