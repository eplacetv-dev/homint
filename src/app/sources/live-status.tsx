"use client";
import { useCallback, useEffect, useState } from "react";

type H = { id: string; ok: boolean; ms: number; note: string };

/** בדיקת זמינות חיה: פונה לכל המקורות עכשיו ומציג מי ענה, תוך כמה זמן ומה יש בו */
export function useHealth() {
  const [data, setData] = useState<{ checkedAt: string; results: H[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const run = useCallback(async () => {
    setBusy(true);
    try { setData(await (await fetch("/api/sources/health", { cache: "no-store" })).json()); } catch { /* נשאיר ריק */ }
    setBusy(false);
  }, []);
  useEffect(() => { run(); }, [run]);
  return { data, busy, run };
}

export function LiveStatus({ ids, children }: { ids: string[]; children: (h: Record<string, H | undefined>, busy: boolean) => React.ReactNode }) {
  const { data, busy, run } = useHealth();
  const map = Object.fromEntries((data?.results ?? []).map((r) => [r.id, r]));
  const ok = data?.results.filter((r) => ids.includes(r.id) && r.ok).length ?? 0;
  return (
    <>
      <div className="src-meter" aria-live="polite">
        <b className="display">{data ? ok : "…"}</b>
        <span>{data ? `מתוך ${ids.length} מקורות ענו עכשיו` : "פונים לכל המקורות…"}</span>
        <span className="muted" style={{ marginInlineStart: "auto", fontSize: 13 }}>{data && `נבדק ב-${new Date(data.checkedAt).toLocaleTimeString("he-IL")}`}</span>
        <button className="btn ghost sm" onClick={run} disabled={busy}>{busy ? "בודקים…" : "בדיקה חוזרת"}</button>
      </div>
      {children(map, busy)}
    </>
  );
}
