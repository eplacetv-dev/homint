"use client";
import { useEffect, useState } from "react";

type Ticket = { id: string; field: string; at: string };
/** F17 — דיווח על טעות בתדריך. מספר פנייה וסטטוס נשמרים אצלכם. */
export function CorrectionForm({ reportId, fields }: { reportId: string; fields: string[] }) {
  const key = `homint_tickets_${reportId}`;
  const [open, setOpen] = useState(false);
  const [field, setField] = useState(fields[0] ?? "אחר");
  const [note, setNote] = useState("");
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  useEffect(() => { try { setTickets(JSON.parse(localStorage.getItem(key) ?? "[]")); } catch { /* */ } }, [key]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg("");
    const res = await fetch(`/api/reports/${reportId}/corrections`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ field, note, email }) });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMsg(d.error ?? "השליחה נכשלה. נסו שוב.");
    const t = [{ id: d.id, field, at: new Date().toISOString() }, ...tickets].slice(0, 20);
    setTickets(t); localStorage.setItem(key, JSON.stringify(t));
    setNote(""); setOpen(false);
    setMsg(`הפנייה התקבלה · מספר ${d.id}. נבדוק מול המקור. התדריך לא משתנה עד שהבדיקה מסתיימת.`);
  }

  return (
    <div className="stack no-print" style={{ "--gap": "10px" } as React.CSSProperties}>
      <button type="button" className="chip" style={{ alignSelf: "flex-start" }} aria-expanded={open} onClick={() => setOpen(!open)}>מצאתם טעות בתדריך? דווחו לנו</button>
      {msg && <p role="status" style={{ fontSize: 14 }}>{msg}</p>}
      {open && (
        <form onSubmit={send} className="panel tight stack" style={{ "--gap": "10px" } as React.CSSProperties}>
          <label className="field">באיזה פרק
            <select className="select" value={field} onChange={(e) => setField(e.target.value)}>{fields.map((f) => <option key={f}>{f}</option>)}<option>אחר</option></select>
          </label>
          <label className="field">מה לא נכון, ומה הנתון הנכון לדעתכם
            <textarea className="input" rows={3} required minLength={5} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="למשל: התוכנית חפ/2129 כבר בוטלה — ראו החלטת הוועדה מ-…" />
          </label>
          <label className="field">מייל לעדכון (לא חובה)
            <input className="input" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <button className="btn" disabled={busy} style={{ alignSelf: "flex-start" }}>{busy ? "שולחים…" : "שליחת הפנייה"}</button>
        </form>
      )}
      {tickets.length > 0 && <ul className="muted" style={{ fontSize: 13, margin: 0, paddingInlineStart: 18 }}>{tickets.map((t) => <li key={t.id}>פנייה {t.id} · {t.field} · {new Date(t.at).toLocaleDateString("he-IL")} · התקבלה</li>)}</ul>}
    </div>
  );
}
