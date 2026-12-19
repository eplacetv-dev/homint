"use client";
import { useEffect, useState } from "react";

interface MyShare { token: string; url: string; expiresAt: string; revokeKey: string; createdAt: string; revoked?: boolean }
const KEY = (id: string) => `homint_shares_${id}`;
const DAYS = [[1, "יום"], [7, "שבוע"], [30, "30 יום"]] as const;

/** F43 — קישור מוגבל לגרסה הנוכחית: תפוגה, ביטול, ובלי פרטי מימון והערות */
export function SharePanel({ reportId, title }: { reportId: string; title: string }) {
  const [days, setDays] = useState<1 | 7 | 30>(7);
  const [list, setList] = useState<MyShare[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => { try { setList(JSON.parse(localStorage.getItem(KEY(reportId)) ?? "[]")); } catch { /* */ } }, [reportId]);
  const save = (l: MyShare[]) => { setList(l); localStorage.setItem(KEY(reportId), JSON.stringify(l)); };
  const abs = (u: string) => new URL(u, window.location.origin).toString();

  async function create() {
    setBusy(true); setMsg("");
    const res = await fetch(`/api/reports/${reportId}/share`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ days }) });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMsg(d.error ?? "יצירת הקישור נכשלה");
    save([{ ...d, createdAt: new Date().toISOString() }, ...list]);
    try { await navigator.clipboard.writeText(abs(d.url)); setMsg("הקישור נוצר והועתק."); } catch { setMsg("הקישור נוצר."); }
  }
  async function revoke(s: MyShare) {
    const res = await fetch(`/api/shares/${s.token}`, { method: "DELETE", headers: { "x-revoke-key": s.revokeKey } });
    if (res.ok || res.status === 404) { save(list.map((x) => (x.token === s.token ? { ...x, revoked: true } : x))); setMsg("הקישור בוטל. מי שפותח אותו יראה שהוא לא פעיל."); }
    else setMsg("הביטול נכשל. נסו שוב.");
  }
  const active = (s: MyShare) => !s.revoked && new Date(s.expiresAt) > new Date();

  return (
    <div className="panel stack no-print share-panel" style={{ "--gap": "12px" } as React.CSSProperties}>
      <b style={{ fontSize: 18 }}>שיתוף מוגבל</b>
      <p className="soft" style={{ fontSize: 15 }}>קישור לקריאה בלבד לגרסה הזו של התדריך. בלי הון עצמי והכנסה, בלי הצ&apos;קליסט וההערות שלכם, ובלי הצ&apos;אט. עדכון התדריך אחר כך לא משנה את מה שהמקבל רואה.</p>
      <div className="row" style={{ "--gap": "8px", alignItems: "center" } as React.CSSProperties}>
        <span className="muted" style={{ fontSize: 14 }}>תוקף:</span>
        <div className="chips" role="radiogroup" aria-label="תוקף הקישור">
          {DAYS.map(([d, l]) => <button key={d} type="button" className="chip" role="radio" aria-checked={days === d} aria-pressed={days === d} onClick={() => setDays(d)}>{l}</button>)}
        </div>
        <button type="button" className="btn" disabled={busy} onClick={create}>{busy ? "יוצרים…" : "יצירת קישור"}</button>
      </div>
      {msg && <p role="status" style={{ fontSize: 14 }}>{msg}</p>}
      {list.length > 0 && (
        <ul className="share-list">
          {list.map((s) => (
            <li key={s.token}>
              <span className={`count ${active(s) ? "" : "muted"}`}>{s.revoked ? "בוטל" : active(s) ? "פעיל" : "פג תוקף"}</span>
              <bdi className="share-url">{abs(s.url)}</bdi>
              <span className="muted" style={{ fontSize: 13 }}>עד {new Date(s.expiresAt).toLocaleDateString("he-IL")}</span>
              {active(s) && <>
                <button type="button" className="chip" onClick={() => navigator.clipboard.writeText(abs(s.url)).then(() => setMsg("הועתק."))}>העתקה</button>
                <a className="chip" href={`https://wa.me/?text=${encodeURIComponent(`${title}\n${abs(s.url)}`)}`} target="_blank" rel="noopener noreferrer">וואטסאפ</a>
                <button type="button" className="chip" onClick={() => revoke(s)}>ביטול</button>
              </>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
