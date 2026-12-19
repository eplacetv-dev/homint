"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LiveScan, runScan, type ScanState } from "./live-scan";
import { AREA_SOURCE_LABEL, PROPERTY_TYPE_LABEL, RENOVATION_LABEL, type AreaSource, type PropertyType, type Renovation } from "@/lib/types";

type Tri = boolean | undefined;
const TRI_KEYS = [["elevator", "מעלית"], ["parking", "חניה"], ["balcony", "מרפסת"], ["storage", "מחסן"], ["mamad", "ממ\"ד"]] as const;
type TriKey = (typeof TRI_KEYS)[number][0];

/** כן / לא / לא ידוע — "לא ידוע" נשאר שונה מ"אין" */
function TriState({ label, value, onChange }: { label: string; value: Tri; onChange: (v: Tri) => void }) {
  const opts: [Tri, string][] = [[true, "יש"], [false, "אין"], [undefined, "לא ידוע"]];
  return (
    <div className="tri" role="radiogroup" aria-label={label}>
      <span className="tri-l">{label}</span>
      {opts.map(([v, l]) => (
        <button key={l} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}

type Purpose = "residence" | "upgrade" | "investment";
const PURPOSES: { id: Purpose; label: string }[] = [
  { id: "residence", label: "דירה ראשונה / יחידה" },
  { id: "upgrade", label: "משפרי דיור" },
  { id: "investment", label: "להשקעה" },
];
const EXAMPLES = ["ביאליק 24, רמת גן", "הרצל 50, ראשון לציון", "ז'בוטינסקי 7, פתח תקווה", "עמק רפאים 30, ירושלים"];

const toNum = (s: string) => {
  const n = Number(s.replace(/[^\d.]/g, ""));
  return s.trim() && Number.isFinite(n) && n > 0 ? n : undefined;
};
const fmtThousands = (s: string) => {
  const d = s.replace(/\D/g, "");
  return d ? Number(d).toLocaleString("he-IL") : "";
};

type Mode = "fields" | "line";
const EMPTY_ADDR = { city: "", street: "", num: "", entrance: "", apt: "", floor: "", floors: "" };

export function SearchForm({ compact = false, defaultAddress = "" }: { compact?: boolean; defaultAddress?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(defaultAddress ? "line" : "fields");
  const [address, setAddress] = useState(defaultAddress);
  const [a, setA] = useState(EMPTY_ADDR);
  const [purpose, setPurpose] = useState<Purpose>("residence");
  const [more, setMore] = useState(true);
  const [f, setF] = useState({ price: "", area: "", rooms: "", year: "", equity: "", income: "" });
  const [flags, setFlags] = useState<Partial<Record<TriKey, boolean>>>({});
  const [ext, setExt] = useState<{ propertyType?: PropertyType; renovation?: Renovation; areaSource?: AreaSource; airDirections?: number }>({});
  const [busy, setBusy] = useState(false);
  const [scan, setScan] = useState<ScanState | null>(null);
  const [err, setErr] = useState("");
  const [cities, setCities] = useState<string[]>([]);
  const [streets, setStreets] = useState<string[]>([]);

  const set = (k: keyof typeof f, money = false) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF({ ...f, [k]: money ? fmtThousands(e.target.value) : e.target.value });
  const setAd = (k: keyof typeof a) => (e: React.ChangeEvent<HTMLInputElement>) => setA({ ...a, [k]: e.target.value });

  // השלמה אוטומטית: יישובים (פעם אחת), ורחובות כשנבחר יישוב מוכר
  useEffect(() => {
    if (mode !== "fields" || cities.length) return;
    fetch("/api/places").then((r) => r.json()).then((d) => setCities(d.cities ?? [])).catch(() => {});
  }, [mode, cities.length]);
  const cityKnown = cities.includes(a.city.trim());
  useEffect(() => {
    if (!cityKnown) return setStreets([]);
    const ctl = new AbortController();
    fetch(`/api/places?city=${encodeURIComponent(a.city.trim())}`, { signal: ctl.signal }).then((r) => r.json()).then((d) => setStreets(d.streets ?? [])).catch(() => {});
    return () => ctl.abort();
  }, [a.city, cityKnown]);

  function composed(): { address: string; error?: string } {
    if (mode === "line") return { address: address.trim() };
    if (!a.city.trim()) return { address: "", error: "בחרו עיר או יישוב" };
    if (!a.street.trim()) return { address: "", error: "הזינו רחוב" };
    return { address: `${a.street.trim()}${a.num.trim() ? " " + a.num.trim() : ""}, ${a.city.trim()}` };
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const c = composed();
    if (c.error) return setErr(c.error);
    start(c.address);
  }

  // לחיצה לפני שהדף נטען עד הסוף שולחת את הטופס כרגיל (?addr=…) — ממשיכים מכאן בלי לאבד את הכתובת
  const resumed = useRef(false);
  useEffect(() => {
    if (resumed.current) return;
    resumed.current = true;
    const u = new URL(window.location.href);
    const g = (k: string) => u.searchParams.get(k)?.trim() ?? "";
    const q = g("addr");
    const fa = { city: g("addr-city"), street: g("addr-street"), num: g("addr-num"), entrance: g("addr-ent"), apt: g("addr-apt"), floor: g("addr-floor"), floors: g("addr-floors") };
    if (!q && !(fa.city && fa.street)) return;
    for (const k of [...u.searchParams.keys()].filter((k) => k.startsWith("addr"))) u.searchParams.delete(k);
    window.history.replaceState(null, "", u.pathname + u.search + u.hash);
    if (q) { setMode("line"); setAddress(q); start(q); return; }
    setA(fa);
    start(`${fa.street}${fa.num ? " " + fa.num : ""}, ${fa.city}`, fa);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function start(addr: string, ad = a) {
    if (busy) return;
    if (addr.trim().length < 4) return setErr("הזינו כתובת מלאה: רחוב, מספר ועיר");
    setBusy(true);
    setErr("");
    setScan({ address: addr.trim(), events: {} });
    const fields = mode === "fields" || ad !== a;
    const fl = fields ? ad.floor.trim() : "";
    try {
      const id = await runScan({
        address: addr, purpose,
        askingPrice: toNum(f.price), areaSqm: toNum(f.area), rooms: toNum(f.rooms),
        floor: fl === "" ? undefined : /קרקע/.test(fl) ? 0 : Number.isFinite(Number(fl)) ? Math.round(Number(fl)) : undefined,
        totalFloors: fields && toNum(ad.floors) ? Math.round(toNum(ad.floors)!) : undefined,
        apartment: fields ? ad.apt.trim() || undefined : undefined,
        entrance: fields ? ad.entrance.trim() || undefined : undefined,
        buildYear: toNum(f.year), equity: toNum(f.equity), monthlyIncome: toNum(f.income),
        ...flags, ...ext,
      }, (fn) => setScan((s) => (s ? fn(s) : s)));
      try {
        const mine = JSON.parse(localStorage.getItem("homint_reports") ?? "[]") as { id: string }[];
        localStorage.setItem("homint_reports", JSON.stringify([{ id, address: addr.trim(), at: new Date().toISOString() }, ...mine.filter((m) => m.id !== id)].slice(0, 30)));
      } catch { /* אין אחסון */ }
      // נותנים רגע לראות את התמונה המלאה, ואז פותחים
      setTimeout(() => router.push(`/report/${id}`), 1600);
    } catch (e) {
      setBusy(false);
      setScan((s) => (s ? { ...s, error: (e as Error).message } : s));
    }
  }

  const pickExample = (x: string) => {
    const [st, city] = x.split(",").map((y) => y.trim());
    const m = st.match(/^(.*\D)\s+(\d+\S*)$/);
    setA({ ...EMPTY_ADDR, city: city ?? "", street: m ? m[1].trim() : st, num: m ? m[2] : "" });
    setAddress(x);
  };

  return (
    <>
      <form onSubmit={submit} className="panel glow stack search" style={{ "--gap": "14px", maxWidth: compact ? 720 : 660 } as React.CSSProperties} aria-label="סריקת נכס">
        <div className="seg" role="tablist" aria-label="איך להזין את הכתובת">
          <button type="button" role="tab" aria-selected={mode === "fields"} onClick={() => setMode("fields")}>לפי שדות</button>
          <button type="button" role="tab" aria-selected={mode === "line"} onClick={() => { if (mode === "fields") { const c = composed(); if (!c.error) setAddress(c.address); } setMode("line"); }}>שורה אחת</button>
        </div>

        {mode === "line" ? (
          <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
            <label htmlFor="addr" className="sr-only">כתובת הנכס</label>
            <input id="addr" name="addr" className="input" style={{ fontSize: 17 }} autoComplete="street-address" placeholder="למשל: הרצל 50 דירה 7 קומה 3, חיפה" value={address} onChange={(e) => setAddress(e.target.value)} />
            <span className="muted" style={{ fontSize: 13 }}>אפשר לכתוב גם דירה, קומה וכניסה בתוך השורה — נפריד אותם לבד.</span>
          </div>
        ) : (
          <div className="addr-grid">
            <label className="field a-city">עיר / יישוב
              <input id="addr" name="addr-city" className="input" list="homint-cities" autoComplete="address-level2" placeholder="חיפה" value={a.city} onChange={setAd("city")} />
            </label>
            <label className="field a-street">רחוב
              <input name="addr-street" className="input" list="homint-streets" autoComplete="address-line1" placeholder={cityKnown ? `${streets.length ? streets.length.toLocaleString("he-IL") + " רחובות ב" + a.city.trim() : "הרצל"}` : "הרצל"} value={a.street} onChange={setAd("street")} />
            </label>
            <label className="field a-num">מס׳ בית<input name="addr-num" className="input" inputMode="numeric" placeholder="50" value={a.num} onChange={setAd("num")} /></label>
            <label className="field">כניסה<input name="addr-ent" className="input" placeholder="—" value={a.entrance} onChange={setAd("entrance")} /></label>
            <label className="field">דירה<input name="addr-apt" className="input" inputMode="numeric" placeholder="7" value={a.apt} onChange={setAd("apt")} /></label>
            <label className="field">קומה<input name="addr-floor" className="input" inputMode="numeric" placeholder="3" value={a.floor} onChange={setAd("floor")} /></label>
            <label className="field">קומות בבניין<input name="addr-floors" className="input" inputMode="numeric" placeholder="4" value={a.floors} onChange={setAd("floors")} /></label>
            <datalist id="homint-cities">{cities.map((c) => <option key={c} value={c} />)}</datalist>
            <datalist id="homint-streets">{streets.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
        )}

        <div className="row" style={{ "--gap": "6px", fontSize: 13 } as React.CSSProperties}>
          <span className="muted">לדוגמה:</span>
          {EXAMPLES.map((x) => (
            <button key={x} type="button" className="chip" style={{ padding: "4px 10px", fontSize: 13 }} onClick={() => pickExample(x)}>{x}</button>
          ))}
        </div>

        <div className="stack" style={{ "--gap": "8px" } as React.CSSProperties}>
          <span className="muted" style={{ fontSize: 13 }} id="purpose-l">מטרת הרכישה (משנה מס רכישה ומימון):</span>
          <div className="chips" role="group" aria-labelledby="purpose-l">
            {PURPOSES.map((p) => (
              <button key={p.id} type="button" className="chip" aria-pressed={purpose === p.id} onClick={() => setPurpose(p.id)}>{p.label}</button>
            ))}
          </div>
        </div>

        <button type="button" className="chip" style={{ alignSelf: "flex-start", border: 0, padding: 0, color: "var(--accent)" }} aria-expanded={more} onClick={() => setMore(!more)}>
          {more ? "− הסתרת פרטי הדירה" : "+ פרטי הדירה מהמודעה (מדייק את התדריך)"}
        </button>
        {more && (
          <div className="stack" style={{ "--gap": "10px" } as React.CSSProperties}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(130px, 100%), 1fr))", gap: 10 }}>
              <label className="field">מחיר מבוקש (₪)<input className="input" inputMode="numeric" placeholder="2,890,000" value={f.price} onChange={set("price", true)} /></label>
              <label className="field">שטח (מ&quot;ר)<input className="input" inputMode="numeric" placeholder="96" value={f.area} onChange={set("area")} /></label>
              <label className="field">חדרים<input className="input" inputMode="decimal" placeholder="4" value={f.rooms} onChange={set("rooms")} /></label>
              <label className="field">שנת בנייה<input className="input" inputMode="numeric" placeholder="1972" value={f.year} onChange={set("year")} /></label>
              <label className="field">הון עצמי (₪)<input className="input" inputMode="numeric" placeholder="900,000" value={f.equity} onChange={set("equity", true)} /></label>
              <label className="field">הכנסה נטו למשק בית (₪)<input className="input" inputMode="numeric" placeholder="28,000" value={f.income} onChange={set("income", true)} /></label>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(150px, 100%), 1fr))", gap: 10 }}>
              <label className="field">סוג הנכס
                <select className="select" value={ext.propertyType ?? ""} onChange={(e) => setExt({ ...ext, propertyType: (e.target.value || undefined) as PropertyType | undefined })}>
                  <option value="">לא צוין</option>
                  {Object.entries(PROPERTY_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <label className="field">מצב הדירה
                <select className="select" value={ext.renovation ?? ""} onChange={(e) => setExt({ ...ext, renovation: (e.target.value || undefined) as Renovation | undefined })}>
                  <option value="">לא צוין</option>
                  {Object.entries(RENOVATION_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <label className="field">מקור השטח
                <select className="select" value={ext.areaSource ?? ""} onChange={(e) => setExt({ ...ext, areaSource: (e.target.value || undefined) as AreaSource | undefined })}>
                  <option value="">לא ידוע</option>
                  {Object.entries(AREA_SOURCE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <label className="field">כיווני אוויר
                <select className="select" value={ext.airDirections ?? ""} onChange={(e) => setExt({ ...ext, airDirections: e.target.value ? Number(e.target.value) : undefined })}>
                  <option value="">לא ידוע</option>
                  {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
            </div>
            <div className="tri-list">
              {TRI_KEYS.map(([k, l]) => <TriState key={k} label={l} value={flags[k]} onChange={(v) => setFlags({ ...flags, [k]: v })} />)}
            </div>
            <span className="muted" style={{ fontSize: 13 }}>מחיר ושטח פותחים את ניתוח המחיר מול עסקאות. קומה ושנת בנייה משפיעות על ממ&quot;ד, רעידות אדמה ומעלית.</span>
          </div>
        )}

        <button className="btn search-go" disabled={busy}>{busy ? "סורקים…" : "סרקו את הנכס"}</button>
        {err && <p role="alert" style={{ color: "var(--bad)" }}>{err}</p>}
        <p className="muted" style={{ fontSize: 13 }}>סיכום וציון בחינם, בלי הרשמה. 17 מקורות ציבוריים נבדקים מול הכתובת — תראו כל אחד עונה.</p>
      </form>

      {scan && (
        <LiveScan state={scan}
          onOpen={() => scan.done && router.push(`/report/${scan.done.id}`)}
          onCancel={() => { setScan(null); setBusy(false); setErr(scan.error ?? ""); }} />
      )}
    </>
  );
}
