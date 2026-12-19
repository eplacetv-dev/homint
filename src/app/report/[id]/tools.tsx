"use client";
import { PdfActions } from "./agent-brand";
import { useEffect, useRef, useState } from "react";

// ───────── סרגל פעולות ─────────
export function ReportActions({ title, filename }: { title: string; filename?: string }) {
  const [toast, setToast] = useState("");
  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(""), 2200); };
  async function share() {
    const url = location.href.split("?")[0];
    if (navigator.share) {
      try { await navigator.share({ title, url }); } catch { /* בוטל */ }
    } else {
      await navigator.clipboard.writeText(url);
      flash("הקישור הועתק");
    }
  }
  return (
    <div className="row no-print" style={{ "--gap": "8px" } as React.CSSProperties}>
      <PdfActions filename={filename ?? title} />
      <button className="btn ghost sm" onClick={share}>↗ שיתוף</button>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

// ───────── תוכן עניינים דביק עם הדגשת הסעיף הפעיל ─────────
export function Toc({ items }: { items: { id: string; label: string }[] }) {
  const [active, setActive] = useState(items[0]?.id);
  useEffect(() => {
    const obs = new IntersectionObserver((es) => {
      const v = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (v) setActive(v.target.id);
    }, { rootMargin: "-90px 0px -60% 0px" });
    items.forEach((i) => { const el = document.getElementById(i.id); if (el) obs.observe(el); });
    return () => obs.disconnect();
  }, [items]);
  return (
    <nav className="toc" aria-label="סעיפי התדריך">
      {items.map((i) => <a key={i.id} href={`#${i.id}`} className={active === i.id ? "active" : ""}>{i.label}</a>)}
    </nav>
  );
}

// ───────── שאלות למוכר: העתקה ושליחה בוואטסאפ ─────────
export function SellerQuestions({ questions, address }: { questions: string[]; address: string }) {
  const [copied, setCopied] = useState(false);
  const text = `שאלות לגבי הדירה ב${address}:\n` + questions.map((q, i) => `${i + 1}. ${q}`).join("\n");
  return (
    <div className="stack" style={{ "--gap": "14px" } as React.CSSProperties}>
      <ol style={{ margin: 0, paddingInlineStart: 22, lineHeight: 1.9, fontSize: 16 }}>{questions.map((q) => <li key={q}>{q}</li>)}</ol>
      <div className="row no-print" style={{ "--gap": "8px" } as React.CSSProperties}>
        <button className="btn sm" onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>{copied ? "✓ הועתק" : "העתקת כל השאלות"}</button>
        <a className="btn ghost sm" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">שליחה בוואטסאפ</a>
      </div>
      <p className="muted" style={{ fontSize: 13 }}>טיפ: שלחו את השאלות בכתב. תשובה כתובה של המוכר היא ראיה אם יתגלה משהו אחרי החתימה.</p>
    </div>
  );
}

// ───────── מעקב החלטה (F38/F39): מצב, נימוק והערה פרטית — נשמר בדפדפן בלבד ─────────
export interface CheckItemView { id: string; phase: string; title: string; who: string; cost: string; why: string; priority: boolean }
type St = "open" | "doing" | "checked" | "rejected";
interface Track { s: St; note?: string; sig?: string; at?: string }
const ST: [St, string][] = [["open", "פתוח"], ["doing", "בטיפול"], ["checked", "נבדק"], ["rejected", "לא רלוונטי"]];
const sigOf = (i: CheckItemView) => { let h = 0; for (const c of i.title + "|" + i.why) h = (h * 31 + c.charCodeAt(0)) | 0; return String(h); };

export function Checklist({ reportId, items, phases }: { reportId: string; items: CheckItemView[]; phases: Record<string, string> }) {
  const key = `homint-check-${reportId}`;
  const [tr, setTr] = useState<Record<string, Track>>({});
  const [openNote, setOpenNote] = useState<string | null>(null);
  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(key) ?? "{}") as Record<string, boolean | Track>;
      // תאימות לגרסה הקודמת (true = בוצע)
      setTr(Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, typeof v === "boolean" ? { s: v ? "checked" : "open" } : v])));
    } catch { /* */ }
  }, [key]);
  const save = (id: string, patch: Partial<Track>, item: CheckItemView) => setTr((d) => {
    const n = { ...d, [id]: { ...(d[id] ?? { s: "open" }), ...patch, sig: sigOf(item), at: new Date().toISOString() } };
    localStorage.setItem(key, JSON.stringify(n));
    return n;
  });
  // עובדה שהשתנתה מאז שסומן "נבדק" — חוזר לבירור עם התראה
  const changed = (i: CheckItemView) => { const t = tr[i.id]; return !!t && t.s === "checked" && !!t.sig && t.sig !== sigOf(i); };
  const stOf = (i: CheckItemView): St => (changed(i) ? "open" : tr[i.id]?.s ?? "open");
  const count = items.filter((i) => ["checked", "rejected"].includes(stOf(i))).length;
  return (
    <div className="stack" style={{ "--gap": "18px" } as React.CSSProperties}>
      <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
        <div className="row" style={{ justifyContent: "space-between", fontSize: 14 }}><span className="soft">נסגרו</span><b>{count} / {items.length}</b></div>
        <div className="bar"><i style={{ width: `${(count / items.length) * 100}%`, background: "var(--good)" }} /></div>
        <p className="muted" style={{ fontSize: 13 }}>המצב וההערות נשמרים רק בדפדפן הזה ולא נכללים בקישור משותף. סימון &quot;נבדק&quot; הוא תיעוד שלכם — לא אימות מקצועי.</p>
      </div>
      {Object.entries(phases).map(([ph, label]) => (
        <div key={ph}>
          <h3 style={{ fontSize: 17, marginBottom: 4 }}>{label}</h3>
          {items.filter((i) => i.phase === ph).map((i) => {
            const st = stOf(i), t = tr[i.id];
            return (
              <div key={i.id} className={`check-item st-${st}`}>
                <span className="check-dot" aria-hidden="true" />
                <span className="stack" style={{ "--gap": "4px" } as React.CSSProperties}>
                  <span className="ttl" style={{ fontWeight: 600 }}>{i.title} {i.priority && <span className="badge sev-warning" style={{ marginInlineStart: 6, fontSize: 11, padding: "1px 8px" }}>חשוב בנכס הזה</span>}</span>
                  <span className="soft" style={{ fontSize: 14, lineHeight: 1.55 }}>{i.why}</span>
                  {changed(i) && <span role="status" className="reopen">! הנתון השתנה מאז שסימנתם &quot;נבדק&quot; — כדאי לבדוק שוב.</span>}
                  <div className="track no-print" role="radiogroup" aria-label={`מצב: ${i.title}`}>
                    {ST.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={st === k} onClick={() => save(i.id, { s: k }, i)}>{l}</button>)}
                    <button type="button" className="note-btn" aria-expanded={openNote === i.id} onClick={() => setOpenNote(openNote === i.id ? null : i.id)}>{t?.note ? "הערה ✎" : "+ הערה"}</button>
                  </div>
                  <span className="print-only muted" style={{ fontSize: 13 }}>מצב: {ST.find(([k]) => k === st)?.[1]} ☐</span>
                  {openNote === i.id && (
                    <label className="no-print" style={{ display: "block" }}>
                      <span className="sr-only">הערה פרטית או נימוק</span>
                      <textarea className="input" rows={2} defaultValue={t?.note ?? ""} placeholder={st === "rejected" ? "למה זה לא רלוונטי?" : "מה גיליתם, ממי, ומתי"} onBlur={(e) => save(i.id, { note: e.target.value.trim() || undefined }, i)} style={{ fontSize: 14, padding: "8px 10px" }} />
                    </label>
                  )}
                  {t?.note && openNote !== i.id && <span className="note-text no-print">{t.note}</span>}
                </span>
                <span className="stack muted" style={{ "--gap": "2px", fontSize: 12, textAlign: "left" } as React.CSSProperties}><span>{i.who}</span><span>{i.cost}</span></span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// ───────── מעקב 90 יום ─────────
export function WatchForm({ reportId }: { reportId: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "ok" | "err">("idle");
  if (state === "ok") return <p style={{ color: "var(--good)" }}>✓ נרשמתם. נעדכן אתכם על תוכנית חדשה, עסקה סמוכה או היתר בנייה ברדיוס 500 מ׳ — ל-90 יום.</p>;
  return (
    <form className="row" style={{ "--gap": "8px" } as React.CSSProperties} onSubmit={async (e) => {
      e.preventDefault(); setState("busy");
      const res = await fetch("/api/watch", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, reportId }) });
      setState(res.ok ? "ok" : "err");
    }}>
      <label htmlFor="watch-em" className="sr-only">אימייל למעקב</label>
      <input id="watch-em" type="email" required className="input" style={{ flex: "1 1 220px" }} placeholder="אימייל לעדכונים" value={email} onChange={(e) => setEmail(e.target.value)} />
      <button className="btn sm" disabled={state === "busy"}>הפעלת מעקב</button>
      {state === "err" && <span role="alert" style={{ color: "var(--bad)", fontSize: 14 }}>לא הצלחנו לרשום. נסו שוב.</span>}
    </form>
  );
}

// ───────── צ'אט עם התדריך ─────────
const SUGGESTED = ["כמה כדאי להציע?", "כמה העסקה תעלה לי בסך הכול?", "כמה הון עצמי אני צריך?", "מה הסיכון הכי גדול כאן?", "לאן רצים באזעקה?", "מה עם היטל השבחה?"];
export function Chat({ reportId }: { reportId: string }) {
  const [msgs, setMsgs] = useState<{ role: "user" | "assistant"; content: string }[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" }); }, [msgs, busy]);

  async function ask(text: string) {
    if (!text.trim() || busy) return;
    const next = [...msgs, { role: "user" as const, content: text.trim() }];
    setMsgs(next); setQ(""); setBusy(true);
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reportId, messages: next.slice(-12) }) });
      const data = await res.json();
      setMsgs([...next, { role: "assistant", content: res.ok ? data.reply : data.error ?? "שגיאה" }]);
    } catch {
      setMsgs([...next, { role: "assistant", content: "שגיאת רשת. נסו שוב." }]);
    } finally { setBusy(false); }
  }

  return (
    <div className="stack" style={{ "--gap": "12px" } as React.CSSProperties}>
      <div className="chat-log" ref={log} aria-live="polite">
        {!msgs.length && <p className="muted" style={{ fontSize: 14 }}>שאלו כל שאלה על הנכס. התשובות מבוססות רק על נתוני התדריך, עם מקור.</p>}
        {msgs.map((m, i) => <div key={i} className={`msg ${m.role}`}>{m.content}</div>)}
        {busy && <div className="msg assistant row" style={{ "--gap": "8px" } as React.CSSProperties}><span className="spinner" /> בודק בתדריך…</div>}
      </div>
      <div className="chips">{SUGGESTED.map((s) => <button key={s} type="button" className="chip" style={{ fontSize: 13, padding: "6px 12px" }} onClick={() => ask(s)}>{s}</button>)}</div>
      <form className="row" style={{ "--gap": "8px" } as React.CSSProperties} onSubmit={(e) => { e.preventDefault(); ask(q); }}>
        <label htmlFor="chat-q" className="sr-only">שאלה על התדריך</label>
        <input id="chat-q" className="input" style={{ flex: "1 1 240px" }} placeholder="למשל: האם הבניין מתאים למשפחה עם ילדים?" value={q} onChange={(e) => setQ(e.target.value)} maxLength={500} />
        <button className="btn" disabled={busy || !q.trim()}>שאלו</button>
      </form>
    </div>
  );
}

// ───────── כפתורי שיתוף צפים: PDF, וואטסאפ, העתקת קישור ─────────
export function ShareFab({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  const [url, setUrl] = useState("");
  useEffect(() => setUrl(location.href.split("?")[0]), []);
  return (
    <div className="share-fab no-print" aria-label="שיתוף התדריך">
      <button title="שמירה כ-PDF" aria-label="שמירה כ-PDF" style={{ background: "#0a2540" }} onClick={() => window.print()}>⤓</button>
      <a title="שיתוף בוואטסאפ" aria-label="שיתוף בוואטסאפ" style={{ background: "#25d366" }} href={`https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`} target="_blank" rel="noopener noreferrer">✆</a>
      <button title="העתקת קישור" aria-label="העתקת קישור" style={{ background: copied ? "#15803d" : "#64748b" }} onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); }}>{copied ? "✓" : "🔗"}</button>
    </div>
  );
}
