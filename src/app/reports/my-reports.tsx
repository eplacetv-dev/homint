"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

type Item = { id: string; address: string; at: string };

export function MyReports() {
  const [list, setList] = useState<Item[] | null>(null);
  useEffect(() => {
    try { setList(JSON.parse(localStorage.getItem("homint_reports") ?? "[]")); } catch { setList([]); }
  }, []);
  const remove = (id: string) => {
    const next = (list ?? []).filter((x) => x.id !== id);
    setList(next);
    localStorage.setItem("homint_reports", JSON.stringify(next));
  };
  if (!list) return null;
  if (!list.length) return (
    <div className="empty-state">
      <b>עוד לא הפקתם תדריך במכשיר הזה</b>
      <span>הקלידו כתובת בעמוד הבית, ותוך כמה שניות תראו 17 מקורות ציבוריים עונים עליה.</span>
      <div className="row" style={{ "--gap": "10px", marginTop: 10 } as React.CSSProperties}><Link href="/#scan" className="btn sm">סריקת כתובת</Link><a href="/api/sample" className="btn ghost sm">תדריך לדוגמה</a></div>
    </div>
  );
  return (
    <>
    {list.length >= 2 && <p><Link href={`/compare?ids=${list.slice(0, 3).map((x) => x.id).join(",")}`} className="btn sm">השוואה בין התדריכים</Link></p>}
    <ul className="my-reports">
      {list.map((r) => (
        <li key={r.id}>
          <Link href={`/report/${r.id}`}><b>{r.address}</b><small>{new Date(r.at).toLocaleString("he-IL", { dateStyle: "medium", timeStyle: "short" })}</small></Link>
          <button className="chip" onClick={() => remove(r.id)} aria-label={`הסרת ${r.address} מהרשימה`}>הסרה</button>
        </li>
      ))}
    </ul>
    </>
  );
}
