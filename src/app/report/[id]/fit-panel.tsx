"use client";
import { useEffect, useMemo, useState } from "react";
import { computeFit, DEFAULT_PREFS, DOMAINS, kidsNeeds, MUSTS, PREFS_KEY, PROFILES, type FitData, type MustId, type Prefs } from "@/lib/fit";
import { CAT } from "@/lib/viz-colors";

export function usePrefs() {
  const [p, setP] = useState<Prefs>(DEFAULT_PREFS);
  useEffect(() => { try { const s = localStorage.getItem(PREFS_KEY); if (s) setP({ ...DEFAULT_PREFS, ...JSON.parse(s) }); } catch { /* */ } }, []);
  const save = (n: Prefs) => { setP(n); localStorage.setItem(PREFS_KEY, JSON.stringify(n)); };
  return [p, save] as const;
}

const STATE = { met: ["✓", "מתקיים", "var(--good)"], contradicts: ["✕", "סותר", "var(--bad)"], unknown: ["?", "לא ידוע", "var(--muted)"] } as const;
const VERDICT = {
  fits: ["מתאים להעדפות שלכם", "var(--good)"],
  check: ["מתאים בתנאי — יש תנאי חובה שעוד לא ידוע", "var(--warn)"],
  fails: ["לא מתאים: תנאי חובה לא מתקיים", "var(--bad)"],
} as const;

/** F44/F45 — התאמה אישית. ההעדפות נשמרות בדפדפן ומשמשות גם את מסך ההשוואה. */
export function FitPanel({ data }: { data: FitData }) {
  const [p, save] = usePrefs();
  const [edit, setEdit] = useState(false);
  const [kid, setKid] = useState("");
  const fit = useMemo(() => computeFit(data, p), [data, p]);
  const [vLabel, vColor] = VERDICT[fit.verdict];
  const toggleMust = (id: MustId) => save({ ...p, musts: p.musts.includes(id) ? p.musts.filter((x) => x !== id) : [...p.musts, id] });
  const totalContrib = fit.parts.reduce((s, x) => s + x.contribution, 0) || 1;

  return (
    <div className="panel stack fit" style={{ "--gap": "14px" } as React.CSSProperties}>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start", "--gap": "12px" } as React.CSSProperties}>
        <div className="stack" style={{ "--gap": "4px" } as React.CSSProperties}>
          <b style={{ fontSize: 18 }}>התאמה אישית · {PROFILES.find((x) => x.id === p.profile)?.label}</b>
          <span role="status" style={{ color: vColor, fontWeight: 700 }}>{fit.verdict === "fails" ? "✕" : fit.verdict === "check" ? "!" : "✓"} {vLabel}</span>
        </div>
        <div className="fit-score" aria-label={`ציון התאמה ${fit.score ?? "לא חושב"} מתוך 100`}><span className="n">{fit.score ?? "—"}</span><small>התאמה</small></div>
      </div>

      <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
        <span className="muted" style={{ fontSize: 13 }}>תרומת כל תחום לציון, לפי המשקלות שלכם</span>
        <div className="fit-bar" role="img" aria-label={fit.parts.filter((x) => x.contribution).map((x) => `${x.label} ${Math.round(x.contribution)}`).join(", ")}>
          {fit.parts.filter((x) => x.contribution > 0).map((x, i) => <i key={x.id} style={{ width: `${(x.contribution / totalContrib) * 100}%`, background: CAT[i % CAT.length] }} title={`${x.label}: ${Math.round(x.contribution)}`} />)}
        </div>
        <div className="fit-legend">
          {fit.parts.map((x, i) => <span key={x.id}><i style={{ background: x.contribution > 0 ? CAT[fit.parts.filter((y) => y.contribution > 0).indexOf(x) % CAT.length] : "transparent" }} />{x.label} {x.score != null ? <b className="num">{x.score}</b> : <em>לא נמדד</em>} · משקל {x.weight}</span>)}
        </div>
      </div>

      {fit.musts.length > 0 && (
        <ul className="fit-musts">
          {fit.musts.map((m) => { const [ic, lb, c] = STATE[m.state]; return <li key={m.id}><span className="ic" style={{ color: c, borderColor: c }} aria-hidden="true">{ic}</span><b>{m.label}</b><span style={{ color: c }}>{lb}</span><span className="muted">{m.note}</span></li>; })}
        </ul>
      )}

      <button type="button" className="chip no-print" style={{ alignSelf: "flex-start" }} aria-expanded={edit} onClick={() => setEdit(!edit)}>{edit ? "סגירת ההעדפות" : "שינוי פרופיל, משקלות ותנאי חובה"}</button>
      {edit && (
        <div className="stack no-print" style={{ "--gap": "14px" } as React.CSSProperties}>
          <div className="chips" role="radiogroup" aria-label="פרופיל">
            {PROFILES.map((x) => <button key={x.id} type="button" className="chip" role="radio" aria-checked={p.profile === x.id} aria-pressed={p.profile === x.id} onClick={() => save({ ...p, profile: x.id, weights: x.weights, musts: x.musts })}>{x.label}</button>)}
          </div>
          <div className="fit-weights">
            {DOMAINS.map((d) => (
              <label key={d.id} className="field"><span>{d.label} <b className="num">{p.weights[d.id]}</b></span>
                <input type="range" min={0} max={5} step={1} value={p.weights[d.id]} onChange={(e) => save({ ...p, weights: { ...p.weights, [d.id]: Number(e.target.value) } })} />
              </label>
            ))}
          </div>
          <fieldset className="fit-fs"><legend>תנאי חובה</legend>
            <div className="chips">{MUSTS.map((m) => <button key={m.id} type="button" className="chip" aria-pressed={p.musts.includes(m.id)} onClick={() => toggleMust(m.id)}>{m.label}</button>)}</div>
          </fieldset>
          <fieldset className="fit-fs"><legend>גילאי ילדים (לא חובה, בלי שמות)</legend>
            <div className="row" style={{ "--gap": "8px", alignItems: "center" } as React.CSSProperties}>
              {p.kids.map((a, i) => <button key={i} type="button" className="chip" onClick={() => save({ ...p, kids: p.kids.filter((_, j) => j !== i) })} aria-label={`הסרת ילד בן ${a}`}>{a} ✕</button>)}
              <input className="input" style={{ width: 90, padding: "8px 10px" }} inputMode="numeric" placeholder="גיל" value={kid} onChange={(e) => setKid(e.target.value.replace(/\D/g, "").slice(0, 2))} onKeyDown={(e) => { if (e.key === "Enter" && kid) { e.preventDefault(); save({ ...p, kids: [...p.kids, Number(kid)].slice(0, 8) }); setKid(""); } }} aria-label="גיל ילד" />
              <button type="button" className="chip" disabled={!kid} onClick={() => { save({ ...p, kids: [...p.kids, Number(kid)].slice(0, 8) }); setKid(""); }}>הוספה</button>
              {p.kids.length > 0 && <button type="button" className="chip" onClick={() => save({ ...p, kids: [] })}>מחיקת נתוני המשפחה</button>}
            </div>
            {kidsNeeds(p.kids).length > 0 && <ul className="muted" style={{ fontSize: 13, margin: "6px 0 0", paddingInlineStart: 18 }}>{kidsNeeds(p.kids).map((k, i) => <li key={i}>{k.text}</li>)}<li>שיבוץ בפועל נקבע לפי אזורי הרישום של העירייה — אין כאן הבטחת רישום.</li></ul>}
          </fieldset>
        </div>
      )}
    </div>
  );
}
