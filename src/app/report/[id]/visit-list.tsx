"use client";
import { useEffect, useState } from "react";
import type { VisitItem } from "@/lib/visit";

interface V { done?: boolean; note?: string }
/** F53/F54 — רשימת ביקור עם הערות. ההערות הן דיווח שלכם: נשמרות בדפדפן ולא משנות ציון. */
export function VisitList({ reportId, items, groups }: { reportId: string; items: VisitItem[]; groups: readonly string[] }) {
  const key = `homint-visit-${reportId}`;
  const [v, setV] = useState<Record<string, V>>({});
  useEffect(() => { try { setV(JSON.parse(localStorage.getItem(key) ?? "{}")); } catch { /* */ } }, [key]);
  const upd = (id: string, p: V) => setV((d) => { const n = { ...d, [id]: { ...d[id], ...p } }; localStorage.setItem(key, JSON.stringify(n)); return n; });
  const clear = () => { if (confirm("למחוק את כל הסימונים וההערות של הביקור?")) { localStorage.removeItem(key); setV({}); } };
  return (
    <div className="stack visit" style={{ "--gap": "14px" } as React.CSSProperties}>
      <p className="muted" style={{ fontSize: 13 }}>הדפיסו או פתחו בטלפון בזמן הביקור. מה שתכתבו כאן הוא דיווח שלכם: הוא נשמר רק בדפדפן הזה ולא משנה את הציון או את הממצאים.</p>
      <div className="visit-grid">
        {groups.map((g) => {
          const list = items.filter((i) => i.group === g);
          if (!list.length) return null;
          return (
            <section key={g} className="visit-col">
              <h4>{g}</h4>
              {list.map((i) => (
                <div key={i.id} className={`visit-item ${v[i.id]?.done ? "done" : ""}`}>
                  <label className="visit-head">
                    <input type="checkbox" checked={!!v[i.id]?.done} onChange={(e) => upd(i.id, { done: e.target.checked })} />
                    <b>{i.title}</b>
                  </label>
                  <span className="soft" style={{ fontSize: 14, lineHeight: 1.55 }}>{i.how}</span>
                  {i.why && <span className="visit-why">{i.why}</span>}
                  <textarea className="input no-print" rows={1} aria-label={`הערה: ${i.title}`} placeholder="מה ראיתם?" defaultValue={v[i.id]?.note ?? ""} onBlur={(e) => upd(i.id, { note: e.target.value.trim() || undefined })} />
                  <span className="print-only visit-lines" aria-hidden="true" />
                </div>
              ))}
            </section>
          );
        })}
      </div>
      <button type="button" className="chip no-print" style={{ alignSelf: "flex-start" }} onClick={clear}>מחיקת סימוני הביקור</button>
    </div>
  );
}
