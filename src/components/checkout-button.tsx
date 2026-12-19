"use client";
import { useState } from "react";

type PaddleGlobal = {
  Environment: { set(env: string): void };
  Initialize(o: { token: string }): void;
  Checkout: { open(o: { items: { priceId: string; quantity: number }[]; customer?: { email: string }; customData?: Record<string, string>; settings?: Record<string, unknown> }): void };
};
declare global { interface Window { Paddle?: PaddleGlobal } }

function loadPaddle(): Promise<PaddleGlobal> {
  if (window.Paddle) return Promise.resolve(window.Paddle);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
    s.onload = () => (window.Paddle ? resolve(window.Paddle) : reject(new Error("Paddle לא נטען")));
    s.onerror = () => reject(new Error("Paddle לא נטען"));
    document.head.appendChild(s);
  });
}

export function CheckoutButton({ reportId, plan = "report", label, compact = false, mock = false }: {
  reportId?: string; plan?: "report" | "docs" | "investor" | "pro"; label: string; compact?: boolean; mock?: boolean;
}) {
  const [open, setOpen] = useState(!compact);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan, email, reportId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (data.kind === "redirect") {
        window.location.href = data.url; // Grow / תשלום מדומה
        return;
      }
      const Paddle = await loadPaddle(); // Paddle overlay
      if (data.environment === "sandbox") Paddle.Environment.set("sandbox");
      Paddle.Initialize({ token: data.clientToken });
      Paddle.Checkout.open({
        items: [{ priceId: data.priceId, quantity: 1 }],
        customer: { email: data.email },
        customData: data.customData,
        settings: { locale: "he", displayMode: "overlay", successUrl: `${location.origin}/checkout/complete?p=${data.purchaseId}` },
      });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!open) return <button type="button" className="btn ghost" style={{ width: "100%" }} onClick={() => setOpen(true)}>{label}</button>;

  const id = `em-${plan}-${reportId ?? "x"}`;
  return (
    <form onSubmit={pay} className="stack" style={{ "--gap": "8px", width: "100%" } as React.CSSProperties}>
      <div className="row" style={{ "--gap": "8px" } as React.CSSProperties}>
        <label htmlFor={id} className="sr-only">אימייל</label>
        <input id={id} type="email" required autoFocus={compact} className="input" style={{ flex: "1 1 200px" }} placeholder="האימייל שלכם" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn" disabled={busy} style={{ flex: compact ? "1 1 100%" : "0 0 auto" }}>{busy ? "פותח תשלום…" : label}</button>
      </div>
      {mock && <span className="muted" style={{ fontSize: 12 }}>מצב דמו: התשלום מדומה ומאושר מיד, לא יחויב כרטיס.</span>}
      {err && <p role="alert" style={{ color: "var(--bad)", fontSize: 14 }}>{err}</p>}
    </form>
  );
}
