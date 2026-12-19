"use client";
import { useEffect, useState } from "react";

/** ממתין לאישור התשלום מה-webhook, ואז מעביר להשלמה (שם נפתחת הגישה). */
export function PaymentPoller({ purchaseId }: { purchaseId: string }) {
  const [status, setStatus] = useState("pending");
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (status === "paid") { window.location.href = `/checkout/complete?p=${purchaseId}`; return; }
    if (tries > 40) return;
    const id = setTimeout(async () => {
      const r = await fetch(`/api/purchases/${purchaseId}`).then((x) => x.json()).catch(() => ({ status: "pending" }));
      setStatus(r.status); setTries((t) => t + 1);
    }, 1500);
    return () => clearTimeout(id);
  }, [status, tries, purchaseId]);

  if (status === "refunded" || status === "canceled") return <><h1 style={{ fontSize: 26 }}>התשלום בוטל</h1><a className="btn" href="/">לדף הבית</a></>;
  return (
    <>
      <span className="spinner" style={{ width: 34, height: 34 }} />
      <span className="eyebrow">{status === "paid" ? "הגישה נפתחה" : "מאמתים את התשלום"}</span>
      <h1 style={{ fontSize: 26 }}>{status === "paid" ? "מעבירים אתכם לתדריך…" : "עוד רגע…"}</h1>
      <p className="soft">{tries > 40 ? "האימות לוקח יותר מהרגיל. רעננו את הדף בעוד דקה, או פנו אלינו — החיוב לא יתבצע פעמיים." : "בדרך כלל זה לוקח כמה שניות. אל תסגרו את החלון."}</p>
    </>
  );
}
