"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { usePrefs } from "@/app/report/[id]/fit-panel";
import { computeFit, PROFILES, type FitData } from "@/lib/fit";
import { AREA_SOURCE_LABEL, PROPERTY_TYPE_LABEL, type AreaSource, type PropertyType } from "@/lib/types";

type Row = {
  id: string; missing?: true; address: string; createdAt: string; full: boolean; demo: boolean;
  askingPrice?: number; areaSqm?: number; areaSource?: AreaSource; rooms?: number; floor?: number; totalFloors?: number; buildYear?: number;
  propertyType?: PropertyType; elevator?: boolean; parking?: boolean; mamad?: boolean;
  score: number; verdict: string; fairPrice?: number; gapPct?: number; compsCount?: number; monthly?: number;
  school?: number; kinder?: number; schools800: number; bus?: number; bus400: number; rail?: number; shelter?: number; alertSec?: number;
  plans?: { approved: number; deposit: number; planning: number; national: number }; quality?: { ok: number; total: number };
  fit: FitData; tasks: string[];
};
type Item = { id: string; address: string; at: string };
type Cell = { v?: number; text: string; note?: string };
type Spec = { group: string; label: string; cell: (r: Row) => Cell; better?: "low" | "high"; paid?: boolean; comparable?: (rows: Row[]) => string | null };

const nis = (n: number) => `${Math.round(n).toLocaleString("he-IL")} ₪`;
const m = (d?: number) => (d == null ? { text: "—" } : { v: d, text: `${d.toLocaleString("he-IL")} מ'` });
const tri = (b?: boolean) => ({ v: b == null ? undefined : b ? 1 : 0, text: b == null ? "לא ידוע" : b ? "יש" : "אין" });

function openTasks(r: Row) {
  try {
    const t = JSON.parse(localStorage.getItem(`homint-check-${r.id}`) ?? "{}") as Record<string, boolean | { s: string }>;
    return r.tasks.filter((id) => { const v = t[id]; return !(v === true || (typeof v === "object" && (v.s === "checked" || v.s === "rejected"))); }).length;
  } catch { return r.tasks.length; }
}

export function Compare() {
  const [mine, setMine] = useState<Item[]>([]);
  const [sel, setSel] = useState<string[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [diffOnly, setDiffOnly] = useState(false);
  const [prefs] = usePrefs();

  useEffect(() => {
    try { setMine(JSON.parse(localStorage.getItem("homint_reports") ?? "[]")); } catch { /* */ }
    const q = new URLSearchParams(location.search).get("ids");
    const saved = q ? q.split(",") : JSON.parse(localStorage.getItem("homint_compare") ?? "[]");
    setSel([...new Set<string>(saved)].slice(0, 5));
  }, []);
  useEffect(() => {
    const url = new URL(location.href);
    if (sel.length) url.searchParams.set("ids", sel.join(",")); else url.searchParams.delete("ids");
    history.replaceState(null, "", url);
    localStorage.setItem("homint_compare", JSON.stringify(sel));
    if (!sel.length) return setRows([]);
    setBusy(true);
    fetch(`/api/compare?ids=${sel.join(",")}`).then((r) => r.json()).then((d) => setRows((d.rows as Row[]).filter((x) => !x.missing))).finally(() => setBusy(false));
  }, [sel]);

  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 5 ? s : [...s, id]));

  const specs: Spec[] = useMemo(() => [
    { group: "מחיר", label: "מחיר מבוקש", cell: (r) => (r.askingPrice ? { v: r.askingPrice, text: nis(r.askingPrice) } : { text: "לא הוזן" }), better: "low" },
    { group: "מחיר", label: "שווי שוק משוער", cell: (r) => (r.fairPrice ? { v: r.fairPrice, text: nis(r.fairPrice), note: r.compsCount ? `${r.compsCount} עסקאות` : undefined } : { text: "אין עסקאות" }), paid: true },
    { group: "מחיר", label: "פער מהשווי", cell: (r) => (r.gapPct != null ? { v: r.gapPct, text: `${r.gapPct > 0 ? "+" : ""}${(r.gapPct * 100).toFixed(1)}%` } : { text: "—" }), better: "low", paid: true },
    {
      group: "מחיר", label: "מחיר מבוקש למ\"ר", better: "low",
      cell: (r) => (r.askingPrice && r.areaSqm ? { v: r.askingPrice / r.areaSqm, text: nis(r.askingPrice / r.areaSqm), note: r.areaSource ? AREA_SOURCE_LABEL[r.areaSource] : "בסיס שטח לא ידוע" } : { text: "חסר שטח" }),
      comparable: (rs) => (new Set(rs.filter((r) => r.areaSqm).map((r) => r.areaSource ?? "?")).size > 1 ? "השטחים נמדדו על בסיס שונה — לא משווים מחיר למ\"ר" : null),
    },
    { group: "מחיר", label: "עלות חודשית משוערת", cell: (r) => (r.monthly ? { v: r.monthly, text: nis(r.monthly), note: "משכנתא + קבועות" } : { text: "—" }), better: "low" },
    { group: "הנכס", label: "סוג", cell: (r) => ({ text: r.propertyType ? PROPERTY_TYPE_LABEL[r.propertyType] : "לא צוין" }) },
    { group: "הנכס", label: "שטח", cell: (r) => (r.areaSqm ? { v: r.areaSqm, text: `${r.areaSqm} מ"ר` } : { text: "לא הוזן" }), better: "high" },
    { group: "הנכס", label: "חדרים", cell: (r) => (r.rooms ? { v: r.rooms, text: String(r.rooms) } : { text: "לא הוזן" }), better: "high" },
    { group: "הנכס", label: "קומה", cell: (r) => ({ text: r.floor != null ? `${r.floor}${r.totalFloors ? ` מתוך ${r.totalFloors}` : ""}` : "לא הוזן" }) },
    { group: "הנכס", label: "שנת בנייה", cell: (r) => (r.buildYear ? { v: r.buildYear, text: String(r.buildYear) } : { text: "לא הוזן" }), better: "high" },
    { group: "הנכס", label: "מעלית", cell: (r) => tri(r.elevator), better: "high" },
    { group: "הנכס", label: "חניה", cell: (r) => tri(r.parking), better: "high" },
    { group: "התאמה", label: "ציון הומינט", cell: (r) => ({ v: r.score, text: String(r.score) }), better: "high" },
    {
      group: "התאמה", label: `התאמה אישית · ${PROFILES.find((p) => p.id === prefs.profile)?.label ?? ""}`, better: "high",
      cell: (r) => { const f = computeFit(r.fit, prefs); return { v: f.verdict === "fails" ? undefined : f.score ?? undefined, text: f.score == null ? "—" : String(f.score), note: f.verdict === "fails" ? "✕ תנאי חובה לא מתקיים" : f.verdict === "check" ? "! תנאי חובה לא ידוע" : "✓ עומד בתנאי החובה" }; },
    },
    { group: "חינוך", label: "בית הספר הקרוב", cell: (r) => m(r.school), better: "low" },
    { group: "חינוך", label: "גן הילדים הקרוב", cell: (r) => m(r.kinder), better: "low" },
    { group: "חינוך", label: "מוסדות חינוך עד 800 מ'", cell: (r) => ({ v: r.schools800, text: String(r.schools800) }), better: "high" },
    { group: "תחבורה", label: "תחנת אוטובוס קרובה", cell: (r) => m(r.bus), better: "low" },
    { group: "תחבורה", label: "תחנות עד 400 מ'", cell: (r) => ({ v: r.bus400, text: String(r.bus400) }), better: "high" },
    { group: "תחבורה", label: "רכבת / רכבת קלה", cell: (r) => m(r.rail), better: "low" },
    { group: "מיגון", label: "ממ\"ד", cell: (r) => tri(r.mamad), better: "high" },
    { group: "מיגון", label: "מקלט ציבורי קרוב", cell: (r) => m(r.shelter), better: "low" },
    { group: "מיגון", label: "זמן התגוננות", cell: (r) => (r.alertSec != null ? { v: r.alertSec, text: `${r.alertSec} שנ'` } : { text: "—" }), better: "high" },
    { group: "תכנון עד 500 מ'", label: "תוכניות מאושרות", cell: (r) => (r.plans ? { v: r.plans.approved, text: String(r.plans.approved) } : { text: "—" }), paid: true },
    { group: "תכנון עד 500 מ'", label: "בהפקדה / בתכנון", cell: (r) => (r.plans ? { v: r.plans.deposit + r.plans.planning, text: `${r.plans.deposit} / ${r.plans.planning}` } : { text: "—" }), paid: true },
    { group: "תכנון עד 500 מ'", label: "תשתית לאומית", cell: (r) => (r.plans ? { v: r.plans.national, text: String(r.plans.national) } : { text: "—" }), paid: true },
    { group: "איכות מידע", label: "מקורות שענו", cell: (r) => (r.quality ? { v: r.quality.ok / r.quality.total, text: `${r.quality.ok} מתוך ${r.quality.total}` } : { text: r.demo ? "דמו" : "—" }), better: "high" },
    { group: "איכות מידע", label: "גרסה", cell: (r) => ({ text: new Date(r.createdAt).toLocaleDateString("he-IL") }) },
    { group: "משימות", label: "משימות פתוחות", cell: (r) => { const n = openTasks(r); return { v: n, text: `${n} מתוך ${r.tasks.length}` }; }, better: "low" },
  ], [prefs]);

  const table = specs.map((s) => {
    const cells = rows.map((r) => (s.paid && !r.full ? { text: "🔒 בתדריך המלא" } as Cell : s.cell(r)));
    const warn = s.comparable?.(rows) ?? null;
    const nums = cells.map((c) => c.v).filter((v): v is number => v != null);
    let best: number | undefined;
    // מנצח רק כשיש לפחות שני ערכים, כולם ניתנים להשוואה ויש ביניהם הבדל. ערך חסר לא מנצח.
    if (s.better && !warn && nums.length >= 2 && new Set(nums).size > 1) best = s.better === "low" ? Math.min(...nums) : Math.max(...nums);
    const same = new Set(cells.map((c) => c.text)).size <= 1;
    return { s, cells, warn, best, same };
  });
  const visible = table.filter((x) => !(diffOnly && x.same));
  let lastGroup = "";

  return (
    <div className="stack" style={{ "--gap": "18px" } as React.CSSProperties}>
      <div className="panel stack" style={{ "--gap": "10px" } as React.CSSProperties}>
        <b>בחרו עד 5 נכסים מהתדריכים שלכם</b>
        {mine.length === 0 ? <p className="soft">אין עדיין תדריכים בדפדפן הזה. <Link href="/#scan">סרקו כתובת</Link> ואז חזרו לכאן.</p> : (
          <div className="chips">{mine.map((x) => <button key={x.id} type="button" className="chip" aria-pressed={sel.includes(x.id)} disabled={!sel.includes(x.id) && sel.length >= 5} onClick={() => toggle(x.id)}>{x.address}</button>)}</div>
        )}
        <p className="muted" style={{ fontSize: 13 }}>ההשוואה נשמרת בכתובת הדף ובדפדפן. ההתאמה האישית מחושבת לפי ההעדפות שבחרתם בתדריך — אותן העדפות לכל הנכסים.</p>
      </div>

      {rows.length > 0 && (
        <>
          <div className="row" style={{ justifyContent: "space-between", alignItems: "center" } as React.CSSProperties}>
            <label className="toggle"><input type="checkbox" checked={diffOnly} onChange={(e) => setDiffOnly(e.target.checked)} /> רק הבדלים</label>
            <button type="button" className="chip" onClick={() => navigator.clipboard.writeText(location.href)}>העתקת קישור להשוואה</button>
          </div>
          <div className="cmp-wrap" aria-busy={busy}>
            <table className="t cmp">
              <caption className="sr-only">השוואת נכסים</caption>
              <thead><tr><th scope="col">מאפיין</th>{rows.map((r) => <th key={r.id} scope="col"><Link href={`/report/${r.id}`}>{r.address}</Link><small>גרסה מ-{new Date(r.createdAt).toLocaleDateString("he-IL")}</small></th>)}</tr></thead>
              <tbody>
                {visible.map(({ s, cells, warn, best }) => {
                  const head = s.group !== lastGroup ? (lastGroup = s.group) : null;
                  return [
                    head && <tr key={`g-${s.group}`} className="cmp-group"><th colSpan={rows.length + 1} scope="colgroup">{s.group}</th></tr>,
                    <tr key={s.label}>
                      <th scope="row">{s.label}{warn && <span className="cmp-warn">{warn}</span>}</th>
                      {cells.map((c, i) => <td key={rows[i].id} className={best != null && c.v === best ? "win" : ""}>{best != null && c.v === best && <span className="sr-only">הטוב ביותר: </span>}<span className="num">{c.text}</span>{c.note && <small>{c.note}</small>}</td>)}
                    </tr>,
                  ];
                })}
              </tbody>
            </table>
          </div>
          <p className="muted" style={{ fontSize: 13 }}>מרחקים בקו אווירי, לא מסלול הליכה. ✓ ירוק מסמן את הערך הטוב ביותר בשורה רק כשכל הערכים ניתנים להשוואה. ערך חסר אף פעם לא &quot;מנצח&quot;.</p>
        </>
      )}
    </div>
  );
}
