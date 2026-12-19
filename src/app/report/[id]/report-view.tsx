import { PROPERTY_TYPE_LABEL, RENOVATION_LABEL } from "@/lib/types";
import Link from "next/link";
import { CheckoutButton } from "@/components/checkout-button";
import { Footer, LogoMark, ScoreRing } from "@/components/brand";
import { canSeeFull } from "@/lib/access";
import { checklist, nextSteps, PHASES } from "@/lib/checklist";
import { costBreakdown, nis, nisShort, pct, PURPOSE_LABEL } from "@/lib/finance";
import { isMockPayments } from "@/lib/payments";
import { LAYERS, scoreColor } from "@/lib/scoring";
import { store } from "@/lib/store";
import type { Finding, LayerId, LayerResult, Report, SourceRef } from "@/lib/types";
import { PrintCover } from "./agent-brand";
import { CompsEditor } from "./comps-editor";
import { CostCalculator } from "./cost-calculator";
import { SatMap } from "./sat-map";
import { SharePanel } from "./share-panel";
import { FitPanel } from "./fit-panel";
import { CorrectionForm } from "./correction-form";
import { EVIDENCE, evidenceKind } from "@/lib/evidence";
import { Scenarios } from "./scenarios";
import { fitData } from "@/lib/fit";
import { VisitList } from "./visit-list";
import { visitChecklist, VISIT_GROUPS } from "@/lib/visit";
import { planStage, STAGE, type PlanStage } from "@/lib/plan-stage";
import { Chat, Checklist, ReportActions, SellerQuestions, ShareFab, Toc, WatchForm } from "./tools";
import { TrendChart } from "./trend-chart";
import { ILL } from "./illustrations";
import { PoiMap } from "./poi-map";
import { CostSplit, FactTile, Gauge, HBars, Proximity, Radar, StatusDonut, toneOf } from "./viz";
import { AirBars, IndexTrend, LandUseMap, Pie, YearBars } from "./viz-extra";
import { LU_COLOR } from "@/lib/viz-colors";
import { WHO_LIMITS } from "@/lib/who";
import { summarize, type ChapterSummary } from "@/lib/chapters";

/** איך מציגים את התדריך: לבעלים, או כקישור משותף מוגבל (F43) — בלי מימון, הערות פרטיות, צ'אט ועריכה */
export type ViewMode = "owner" | "shared";
export interface ShareInfo { createdAt: string; expiresAt: string }

const SEV_LABEL: Record<Finding["severity"], string> = { ok: "תקין", positive: "חיובי", info: "מידע", watch: "לבדיקה", warning: "אזהרה", critical: "חוסם" };
const CONF: Record<LayerResult["confidence"], string> = { high: "נתונים מלאים", medium: "נתונים חלקיים", low: "נתונים מועטים", none: "לא נבדק" };
const TONE_ICON: Record<Report["verdictTone"], [string, string]> = { go: ["✓", "var(--good)"], "go-negotiate": ["↗", "var(--accent)"], caution: ["!", "var(--warn)"], stop: ["✕", "var(--bad)"] };

function Src({ s }: { s: SourceRef }) {
  const t = `נאסף ${new Date(s.retrievedAt).toLocaleDateString("he-IL")}${s.dataDate ? ` · נתון מ-${s.dataDate}` : ""}`;
  const label = `${s.name}${s.dataDate ? ` · ${s.dataDate}` : ""}`;
  const k = evidenceKind(s);
  const tag = <span className={`ev ev-${k}`} title={EVIDENCE[k].hint}>{EVIDENCE[k].label}</span>;
  return <span className="src-wrap">{tag}{s.url ? <a className="src" href={s.url} target="_blank" rel="noopener noreferrer" title={t}>{label} ↗</a> : <span className="src" title={t}>{label}</span>}</span>;
}

function Section({ id, code, title, sub, children, glow, className }: { id: string; code?: string; title: string; sub?: string; children: React.ReactNode; glow?: boolean; className?: string }) {
  return (
    <section id={id} className={`panel stack ${glow ? "glow" : ""} ${className ?? ""}`} style={{ "--gap": "18px" } as React.CSSProperties} aria-labelledby={`${id}-h`}>
      <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
        <div className="section-title">{code && <span className="code">{code}</span>}<h2 id={`${id}-h`}>{title}</h2></div>
        {sub && <p className="section-sub">{sub}</p>}
      </div>
      {children}
    </section>
  );
}

/** מיקום המחיר: טווח שווי שוק, עסקאות מנורמלות לשטח הדירה, ומחיר מבוקש — על ציר אחד */
function PriceStrip({ r }: { r: Report }) {
  const m = r.market!, area = r.target.areaSqm ?? 90, ask = r.target.askingPrice;
  const comps = r.comparables.map((c) => ({ c, v: (c.adjPpsqm ?? c.price / c.areaSqm) * area }));
  const all = [...comps.map((x) => x.v), m.fairRange.low, m.fairRange.high, ...(ask ? [ask] : [])];
  const lo = Math.min(...all) * 0.97, hi = Math.max(...all) * 1.03;
  const W = 600, H = 118, X = (v: number) => 20 + ((v - lo) / (hi - lo)) * (W - 40);
  const askColor = ask && ask > m.fairRange.high ? "var(--bad)" : "var(--good)";
  return (
    <figure style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ direction: "ltr" }} role="img" aria-label={`שווי שוק ${nis(m.fairRange.low)} עד ${nis(m.fairRange.high)}${ask ? `, מחיר מבוקש ${nis(ask)}` : ""}`}>
        <line x1={20} x2={W - 20} y1={70} y2={70} stroke="rgba(var(--line-rgb), .25)" strokeWidth="2" />
        <rect x={X(m.fairRange.low)} y={56} width={X(m.fairRange.high) - X(m.fairRange.low)} height={28} rx={6} fill="rgba(var(--accent-rgb), .16)" stroke="rgba(var(--accent-rgb), .5)" />
        <text x={(X(m.fairRange.low) + X(m.fairRange.high)) / 2} y={104} textAnchor="middle" fontSize="12" fill="var(--soft)" style={{ direction: "rtl" }}>טווח שווי שוק</text>
        {comps.map(({ c, v }, i) => (
          <circle key={i} cx={X(v)} cy={70} r={5} fill="var(--soft)" stroke="var(--bg)" strokeWidth="2"><title>{`${c.address} · ${c.date} · מנורמל לשטח הדירה: ${nis(v)}`}</title></circle>
        ))}
        {ask && <g>
          <line x1={X(ask)} x2={X(ask)} y1={30} y2={86} stroke={askColor} strokeWidth="2" />
          <text x={X(ask)} y={22} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--text)" style={{ direction: "rtl" }}>מבוקש {nisShort(ask)}</text>
        </g>}
        <text x={20} y={H - 2} fontSize="11" fill="var(--muted)">{nisShort(lo)}</text>
        <text x={W - 20} y={H - 2} fontSize="11" fill="var(--muted)" textAnchor="end">{nisShort(hi)}</text>
      </svg>
      <figcaption className="muted" style={{ fontSize: 12 }}>● כל נקודה = עסקת השוואה, מנורמלת לשטח, לקומה ולמועד של הדירה הזו. רחפו לפרטים.</figcaption>
    </figure>
  );
}

function Locked({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div className="locked" aria-hidden="true">
      <div className="blurred">{children}</div>
      <div className="lock-cta"><a href="#unlock" className="btn sm" tabIndex={-1}>🔒 {label}</a></div>
    </div>
  );
}


// ───────── פרקים ─────────
const TONE_COLOR = { good: "var(--good)", warn: "var(--warn)", bad: "var(--bad)", neutral: "var(--accent)" } as const;
const TONE_WORD = { good: "תקין", warn: "לתשומת לב", bad: "דורש טיפול", neutral: "מידע" } as const;
const SHORT: Record<string, string> = { price: "מחיר", planning: "תכנון", legal: "משפט", environment: "סביבה", security: "מיגון", neighborhood: "שכונה", investment: "השקעה" };
const two = (n: number) => String(n).padStart(2, "0");

function Chapter({ n, id, ill, kicker, title, sub, score, summary, children, className }: {
  n: number; id: string; ill: string; kicker: string; title: string; sub?: string; score?: number | null; summary?: ChapterSummary; children: React.ReactNode; className?: string;
}) {
  const Ill = ILL[ill];
  return (
    <section id={id} className={`chapter panel ${className ?? ""}`} aria-labelledby={`${id}-h`}>
      <header className="ch-head">
        <span className="ch-num" aria-hidden="true">{two(n)}</span>
        <div className="ch-titles">
          <span className="ch-kicker">פרק {two(n)} · {kicker}</span>
          <h2 id={`${id}-h`} className="display">{title}</h2>
          {sub && <p className="section-sub">{sub}</p>}
        </div>
        <div className="ch-side">
          {Ill && <Ill />}
          {score != null && <span className="ch-score" style={{ color: toneOf(score), borderColor: toneOf(score) }}><b>{score}</b><small>/100</small></span>}
        </div>
      </header>
      <div className="ch-body stack" style={{ "--gap": "18px" } as React.CSSProperties}>{children}</div>
      {summary && <ChapterEnd s={summary} />}
    </section>
  );
}

function ChapterEnd({ s }: { s: ChapterSummary }) {
  return (
    <aside className="ch-end" style={{ "--tone": TONE_COLOR[s.tone] } as React.CSSProperties} aria-label="סיכום הפרק">
      <div className="ch-end-bl">
        <span className="ch-end-tag">שורה תחתונה · {TONE_WORD[s.tone]}</span>
        <p>{s.bottomLine}</p>
      </div>
      {(s.actions.length > 0 || s.checks.length > 0) && (
        <div className="ch-end-cols">
          {s.actions.length > 0 && <div><b>מה לעשות עכשיו</b><ol>{s.actions.map((a) => <li key={a}>{a}</li>)}</ol></div>}
          {s.checks.length > 0 && <div><b>מה לבדוק</b><ul className="checks-ul">{s.checks.map((c) => <li key={c}>{c}</li>)}</ul></div>}
        </div>
      )}
    </aside>
  );
}

function Findings({ list }: { list: Finding[] }) {
  const oks = list.filter((f) => f.severity === "ok");
  const main = list.filter((f) => f.severity !== "ok");
  if (!list.length) return null;
  return (
    <div className="stack" style={{ "--gap": "0px" } as React.CSSProperties}>
      {main.map((f) => (
        <div key={f.code + f.title} className="finding">
          <span className={`badge sev-${f.severity}`}><span className="dot" />{SEV_LABEL[f.severity]}</span>
          <div className="stack" style={{ "--gap": "4px" } as React.CSSProperties}>
            <b>{f.title}</b>
            {f.detail && <span className="soft" style={{ fontSize: 15, lineHeight: 1.65 }}>{f.detail}</span>}
            <div className="row" style={{ "--gap": "8px" } as React.CSSProperties}>
              <Src s={f.source} />
              {f.costImpact && <span className="badge" style={{ color: f.costImpact.low < 0 ? "var(--good)" : "var(--warn)", fontWeight: 500 }}>{f.costImpact.label}: {nis(Math.abs(f.costImpact.low))}–{nis(Math.abs(f.costImpact.high))}</span>}
            </div>
          </div>
          {f.action && <div className="act"><b style={{ color: "var(--text)" }}>מה זה אומר עבורכם: </b>{f.action}</div>}
        </div>
      ))}
      {oks.length > 0 && (
        <div className="ok-grid" style={{ borderTop: main.length ? "1px solid var(--line)" : 0, paddingTop: main.length ? 14 : 0 }}>
          {oks.map((f) => (
            <div key={f.code} className="row" style={{ "--gap": "8px", alignItems: "flex-start", fontSize: 14 } as React.CSSProperties} title={`${f.detail} · ${f.source.name}`}>
              <span className="sicon" style={{ color: "var(--good)" }}>✓</span><span>{f.title}<br /><span className="muted" style={{ fontSize: 12 }}>{f.source.name}</span></span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const KIND_LABEL: Record<string, string> = { "urban-renewal": "התחדשות עירונית", tower: "בנייה רוויה / מגדלים", transit: "תחבורה ציבורית", road: "דרכים", public: "מבני ציבור ושצ\"פ", other: "אחר" };
const nearestOf = (r: Report, kinds: string[]) => (r.pois ?? []).filter((p) => kinds.includes(p.kind)).sort((a, b) => a.d - b.d)[0]?.d;

export async function ReportView({ r, welcome, mode = "owner", share }: { r: Report; welcome?: string; mode?: ViewMode; share?: ShareInfo }) {
  const shared = mode === "shared";
  const unlocked = shared || (await canSeeFull(r.id, { sample: r.sample }));
  const t = r.target, m = r.market, n = r.negotiation;
  const [icon, iconColor] = TONE_ICON[r.verdictTone];
  const priceForCost = unlocked && n ? n.high : t.askingPrice ?? m?.fairPrice ?? 0;
  const cost = priceForCost ? costBreakdown({ price: priceForCost, purpose: t.purpose, equity: shared ? undefined : t.equity, monthlyIncome: shared ? undefined : t.monthlyIncome, withBroker: true }) : null;
  const age = new Date().getFullYear() - (t.buildYear ?? 2000);
  const reno = age > 40 ? 120_000 : age > 25 ? 60_000 : 0;
  const mock = isMockPayments();
  const findingsAll = r.layers.flatMap((l) => l.findings);
  const live = unlocked && !r.demo;
  const facts = [t.propertyType && t.propertyType !== "apartment" && PROPERTY_TYPE_LABEL[t.propertyType], t.apartment && `דירה ${t.apartment}${t.entrance ? ` · כניסה ${t.entrance}` : ""}`, !t.apartment && t.entrance && `כניסה ${t.entrance}`, t.rooms && `${t.rooms} חדרים`, t.areaSqm && `${t.areaSqm} מ"ר`, t.floor != null && `קומה ${t.floor}${t.totalFloors ? `/${t.totalFloors}` : ""}`, t.buildYear && `נבנה ${t.buildYear}`, t.renovation && RENOVATION_LABEL[t.renovation], t.askingPrice && `מחיר מבוקש ${nis(t.askingPrice)}`].filter(Boolean).join(" · ");
  const L = (id: LayerId) => r.layers.find((l) => l.id === id);
  const sc = (id: LayerId) => { const l = L(id); return l && l.confidence !== "none" ? l.score : null; };
  const fl = (id: LayerId) => L(id)?.findings ?? [];
  const pois = r.pois ?? [];
  const x = r.extras;

  // תוכן העניינים — אותו מבנה לסרגל הצד, לעמוד "בתדריך הזה" ול-PDF
  const chapters = (unlocked ? [
    { id: "decision", ill: "overview", title: "תמונת מצב", q: "השורה התחתונה בדקה אחת", score: r.overallScore },
    { id: "price", ill: "price", title: "מחיר, שוק והשקעה", q: "האם המחיר הוגן וכמה להציע?", score: sc("price") },
    { id: "planning", ill: "planning", title: "מה בונים סביב הבית", q: "כל התוכניות על תצלום אוויר", score: sc("planning") },
    { id: "area", ill: "neighborhood", title: "השכונה על המפה", q: "מה יש במרחק הליכה?", score: sc("neighborhood") },
    { id: "environment", ill: "environment", title: "סביבה ובריאות", q: "קרינה, דלק, רעש וסייסמיקה", score: sc("environment") },
    { id: "security", ill: "security", title: "ביטחון ומיגון", q: "לאן רצים באזעקה?", score: sc("security") },
    { id: "legal", ill: "legal", title: "משפט ורישום", q: "האם הנכס נקי? אילו מסמכים להשיג", score: sc("legal") },
    ...(r.inspection ? [{ id: "inspection", ill: "house", title: "הבית עצמו", q: "מה בודק הבית צריך לבדוק", score: null }] : []),
    { id: "costs", ill: "costs", title: "עלות ומשכנתא", q: "כמה העסקה עולה באמת", score: null },
    { id: "action", ill: "action", title: "תוכנית פעולה", q: "שאלות למוכר, צ'קליסט וצעדים", score: null },
  ] : [
    { id: "decision", ill: "overview", title: "תמונת מצב", q: "ציון, שכבות ודגלים", score: r.overallScore },
    { id: "costs", ill: "costs", title: "עלות ומשכנתא", q: "כמה העסקה עולה באמת", score: null },
    { id: "legal", ill: "legal", title: "מסמכים רשמיים", q: "מה להשיג לפני חתימה", score: null },
    { id: "action", ill: "action", title: "הצעדים הבאים", q: "מהתדריך ועד המפתח", score: null },
  ]).filter((c) => !(shared && c.id === "costs")).map((c, i) => ({ ...c, n: i + 1 }));
  const num = (id: string) => chapters.find((c) => c.id === id)?.n ?? 0;

  const toc = [
    { id: "contents", label: "בתדריך הזה" },
    ...chapters.map((c) => ({ id: c.id, label: `${two(c.n)} · ${c.title}` })),
    ...(!unlocked ? [{ id: "unlock", label: "🔒 התדריך המלא" }] : []),
    ...(unlocked && !shared ? [{ id: "chat", label: "שאלו את התדריך" }] : []),
    { id: "sources", label: "מקורות ומתודולוגיה" },
  ];

  const overviewSum: ChapterSummary = {
    bottomLine: `${r.verdict}. ${r.status.issues ? `${r.status.issues} בעיות ו-` : ""}${r.status.attention} נקודות לתשומת לב מתוך ${r.status.issues + r.status.attention + r.status.ok} בדיקות.`,
    tone: r.verdictTone === "stop" ? "bad" : r.verdictTone === "caution" ? "warn" : "good",
    actions: r.redFlags.map((f) => f.action).filter((x): x is string => !!x).slice(0, 4),
    checks: r.verdictChangers.slice(0, 3),
  };

  const proxRows = [
    { label: "תחנת אוטובוס", kinds: ["bus"], glyph: "א", color: "#257de0" },
    { label: "רכבת / רכבת קלה", kinds: ["rail", "lrt", "brt"], glyph: "R", color: "#257de0" },
    { label: "בית ספר", kinds: ["school"], glyph: "ב", color: "#f47230" },
    { label: "גן ילדים / מעון", kinds: ["kinder"], glyph: "ג", color: "#f47230" },
    { label: "גינה / פארק", kinds: ["park"], glyph: "♣", color: "#00a888" },
    { label: "מרפאה / בית מרקחת", kinds: ["clinic"], glyph: "+", color: "#00a888" },
    { label: "סופרמרקט", kinds: ["shop"], glyph: "$", color: "#00a888" },
    { label: "מקלט ציבורי", kinds: ["shelter"], glyph: "⛨", color: "#0a2540" },
  ].map((x) => ({ ...x, d: nearestOf(r, x.kinds) })).filter((x): x is typeof x & { d: number } => x.d != null);
  // רכבת יכולה להיות רחוקה מהרדיוס של נקודות המפה — נשלים מהממצא
  const railFinding = fl("neighborhood").find((f) => f.code === "NBH-04");
  const antenna = fl("environment").find((f) => f.code === "ENV-01");
  const antennaPct = antenna?.detail?.match(/([\d.]+)%/)?.[1];
  const alertSec = Number(fl("security").find((f) => f.code === "SEC-01" || f.code === "SEC-02")?.title.match(/(\d+)\s*שניות/)?.[1] ?? NaN);
  const planKinds = Object.entries(r.plans.reduce<Record<string, number>>((a, p) => ((a[p.kind] = (a[p.kind] ?? 0) + 1), a), {})).sort((a, b) => b[1] - a[1]);
  const planStatus = Object.entries(r.plans.reduce<Record<string, number>>((a, p) => { const k = /אישור|מאושר/.test(p.status) ? "מאושרת" : /הפקדה|מופקד/.test(p.status) ? "בהפקדה" : "בהליך / אחר"; a[k] = (a[k] ?? 0) + 1; return a; }, {}));
  const unitsOf = (p: Report["plans"][number]) => Number(p.meaning?.match(/תוספת כ-(\d+)/)?.[1]) || 0;
  const units = r.plans.reduce((s, p) => s + unitsOf(p), 0);
  const staged = r.plans.map((p) => ({ p, stage: planStage(p) }));
  const stageOrder: PlanStage[] = ["planning", "deposit", "approved"];

  return (
    <>
      <header className="nav">
        <div className="wrap">
          <Link href="/" className="logo"><LogoMark /> הומינט</Link>
          <span className="mono muted report-id" style={{ fontSize: 12 }}>תדריך · {r.id.slice(0, 8).toUpperCase()} · {new Date(r.createdAt).toLocaleDateString("he-IL")}</span>
          <ReportActions title={`תדריך הומינט · ${t.normalizedAddress}, ${t.city}`} filename={`תדריך נכס - ${t.normalizedAddress} ${t.city}`} />
        </div>
      </header>

      <main id="main" className="wrap stack report-doc" style={{ "--gap": "22px", padding: "22px 20px 80px" } as React.CSSProperties}>
        {r.demo && <div className="demo-banner">מצב הדגמה: הנתונים בתדריך מחוללים להמחשה ואינם נתוני אמת על הכתובת.{r.sample ? " זהו תדריך לדוגמה — פתוח במלואו." : ""}</div>}
        {shared && share && <div className="share-banner" role="note"><b>גרסה משותפת לקריאה בלבד</b> · התדריך כפי שהיה ב-{new Date(r.createdAt).toLocaleDateString("he-IL")} · הקישור בתוקף עד {new Date(share.expiresAt).toLocaleDateString("he-IL")}. לא כולל פרטי מימון, הערות ומעקב אישי.</div>}
        <PrintCover address={t.normalizedAddress} city={t.city} score={r.overallScore} verdict={r.verdict} reportId={r.id} date={new Date(r.createdAt).toLocaleDateString("he-IL")} facts={facts} counts={r.status} />
        {!r.demo && (
          <div className="live-banner" role="note">
            <span className="live-dot" aria-hidden="true" />
            <span><b>נתוני אמת לכתובת הזו</b> · נאסף {new Date(r.createdAt).toLocaleDateString("he-IL")} מ-{r.sources.length} מקורות רשמיים{m?.compsCount ? ` · ${m.compsCount} עסקאות השוואה` : ""}</span>
            {r.geoPrecision && r.geoPrecision !== "address" && <span style={{ color: "var(--warn)" }}>· ⚠ המיקום אותר ברמת {r.geoPrecision === "street" ? "רחוב" : "יישוב"} בלבד — בדיקות המרחק משוערות</span>}
          </div>
        )}
        {welcome && unlocked && <div className="verdict go" role="status"><b style={{ color: "var(--good)" }}>✓</b> התשלום התקבל — התדריך המלא פתוח. שמרו את הקישור; הגישה שמורה בדפדפן הזה.{welcome === "docs" && " המסמכים הרשמיים יישלחו למייל שלכם תוך 24 שעות (ימי עסקים)."}</div>}

        {/* ───── שער ───── */}
        <section className="dark band grid-bg hero-report">
          <div className="hr-main stack" style={{ "--gap": "14px" } as React.CSSProperties}>
            <span className="badge" style={{ color: "var(--accent)", alignSelf: "flex-start" }}>● הומינט · תדריך נכס{t.neighborhood ? ` · ${t.neighborhood}` : ""}</span>
            <h1 className="display hr-title">{t.normalizedAddress}<span>{t.city}</span></h1>
            <div className="hr-chips">
              {[t.propertyType && t.propertyType !== "apartment" && PROPERTY_TYPE_LABEL[t.propertyType], t.apartment && `דירה ${t.apartment}${t.entrance ? ` · כניסה ${t.entrance}` : ""}`, !t.apartment && t.entrance && `כניסה ${t.entrance}`, t.rooms && `${t.rooms} חדרים`, t.areaSqm && `${t.areaSqm} מ"ר`, t.floor != null && `קומה ${t.floor}${t.totalFloors ? `/${t.totalFloors}` : ""}`, t.buildYear && `נבנה ${t.buildYear}`, t.renovation && RENOVATION_LABEL[t.renovation],
                t.elevator != null && (t.elevator ? "מעלית" : "ללא מעלית"), t.parking != null && (t.parking ? "חניה" : "ללא חניה"), PURPOSE_LABEL[t.purpose], t.askingPrice && `מבוקש ${nis(t.askingPrice)}`]
                .filter(Boolean).map((x) => <span key={String(x)}>{x}</span>)}
            </div>
            <div className={`verdict ${r.verdictTone}`} style={{ background: "rgba(255,255,255,.06)" }}>
              <span style={{ fontSize: 26, fontWeight: 800, color: iconColor, width: 28, textAlign: "center" }} aria-hidden="true">{icon}</span>
              <div className="stack" style={{ "--gap": "2px" } as React.CSSProperties}><span className="muted" style={{ fontSize: 12 }}>ההמלצה שלנו</span><b style={{ fontSize: 19 }}>{r.verdict}</b></div>
            </div>
          </div>
          <div className="hr-side">
            <ScoreRing score={r.overallScore} size={150} color={r.verdictTone === "stop" ? "var(--bad)" : undefined} />
            <div className="status-row" aria-label="סיכום ממצאים">
              <div className="status"><b style={{ color: "var(--bad)" }}>{r.status.issues}</b><span>✕ בעיות</span></div>
              <div className="status"><b style={{ color: "var(--warn)" }}>{r.status.attention}</b><span>! לתשומת לב</span></div>
              <div className="status"><b style={{ color: "var(--good)" }}>{r.status.ok}</b><span>✓ תקין</span></div>
            </div>
          </div>
        </section>

        {/* ───── תוכן עניינים ───── */}
        <section id="contents" className="contents panel" aria-labelledby="contents-h">
          <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-end" }}>
            <div className="stack" style={{ "--gap": "4px" } as React.CSSProperties}>
              <span className="ch-kicker">תוכן העניינים</span>
              <h2 id="contents-h" className="display" style={{ fontSize: "clamp(26px, 3.4vw, 36px)" }}>בתדריך הזה</h2>
            </div>
            <span className="muted" style={{ fontSize: 13 }}>{chapters.length} פרקים · {r.status.issues + r.status.attention + r.status.ok} בדיקות · {r.sources.length} מקורות</span>
          </div>
          <ol className="contents-grid">
            {chapters.map((c) => {
              const Ill = ILL[c.ill];
              return (
                <li key={c.id}>
                  <a href={`#${c.id}`} className="contents-card">
                    <span className="cc-num">{two(c.n)}</span>
                    <span className="cc-ill" aria-hidden="true">{Ill && <Ill />}</span>
                    <span className="cc-text"><b>{c.title}</b><span>{c.q}</span></span>
                    {c.score != null && <span className="cc-score" style={{ color: toneOf(c.score) }}>{c.score}</span>}
                  </a>
                </li>
              );
            })}
          </ol>
        </section>

        <div className="report-layout">
          <Toc items={toc} />
          <div className="stack" style={{ "--gap": "26px", minWidth: 0 } as React.CSSProperties}>

            {/* ═════ 01 · תמונת מצב ═════ */}
            <Chapter n={num("decision")} id="decision" ill="overview" kicker="סיכום מנהלים" title="תמונת מצב" sub="המספרים שצריך לדעת לפני שממשיכים לדבר עם המוכר." score={r.overallScore} summary={unlocked ? overviewSum : undefined}>
              {unlocked && m && n && cost ? (
                <div className="kpis">
                  <div className="panel tight kpi"><span className="label">שווי שוק משוער</span><span className="value">{nisShort(m.fairPrice)}</span><span className="hint">{nis(m.fairRange.low)}–{nis(m.fairRange.high)}</span></div>
                  <div className="panel tight kpi"><span className="label">פער מהמחיר המבוקש</span><span className="value" style={{ color: (m.askingGapPct ?? 0) > 0.04 ? "var(--bad)" : (m.askingGapPct ?? 0) > 0.01 ? "var(--warn)" : "var(--good)" }}>{m.askingGapPct != null ? <span className="ltr">{`${m.askingGapPct > 0 ? "+" : ""}${pct(m.askingGapPct, 1)}`}</span> : "—"}</span><span className="hint">{t.askingPrice ? `${nis(Math.abs(t.askingPrice - m.fairPrice))} ${t.askingPrice > m.fairPrice ? "מעל" : "מתחת"} לשוק` : "לא הוזן מחיר"}</span></div>
                  <div className="panel tight kpi"><span className="label">הצעה מומלצת</span><span className="value">{nisShort(n.high)}</span><span className="hint">פתיחה ב-{nis(n.opening)} · עצירה ב-{nis(n.walkAway)}</span></div>
                  <div className="panel tight kpi"><span className="label">עלות כוללת · החזר חודשי</span><span className="value">{nisShort(cost.totalCost)}</span><span className="hint">כ-{nis(cost.payment)} לחודש למשכנתא</span></div>
                </div>
              ) : unlocked && !m ? (
                <div className="kpis">
                  <div className="panel tight kpi"><span className="label">ציון הנכס (ללא מחיר)</span><span className="value">{r.overallScore}</span><span className="hint">{r.status.issues} בעיות · {r.status.attention} לבדיקה</span></div>
                  {cost && <div className="panel tight kpi"><span className="label">עלות כוללת לפי המחיר המבוקש</span><span className="value">{nisShort(cost.totalCost)}</span><span className="hint">כולל מס רכישה, עו&quot;ד, תיווך ונלוות</span></div>}
                  {cost && <div className="panel tight kpi"><span className="label">הון עצמי נדרש · החזר חודשי</span><span className="value">{nisShort(cost.minEquity)}</span><span className="hint">כ-{nis(cost.payment)} לחודש למשכנתא</span></div>}
                  <div className="panel tight kpi"><span className="label">שווי שוק</span><span className="value" style={{ fontSize: 20 }}>טרם חושב</span><span className="hint"><a href="#comps">הוסיפו 2+ עסקאות מ-nadlan.gov.il ←</a></span></div>
                </div>
              ) : (
                <Locked label="שווי שוק, הצעה מומלצת ועלות כוללת">
                  <div className="kpis">
                    {["שווי שוק משוער", "פער מהמחיר המבוקש", "הצעה מומלצת", "עלות כוללת · החזר חודשי"].map((k) => (
                      <div key={k} className="panel tight kpi"><span className="label">{k}</span><span className="value">₪ •,•••,•••</span><span className="hint">•••• – ••••</span></div>
                    ))}
                  </div>
                </Locked>
              )}
              {unlocked && r.executiveSummary && <p className="lede">{r.executiveSummary}</p>}

              <div className="viz-duo">
                <figure className="panel tight stack" style={{ "--gap": "6px", margin: 0 } as React.CSSProperties}>
                  <b>פרופיל הנכס · 7 שכבות</b>
                  <Radar items={r.layers.map((l) => ({ label: SHORT[l.id] ?? l.title, value: l.confidence === "none" ? null : l.score }))} />
                  <figcaption className="muted" style={{ fontSize: 12 }}>ככל שהצורה מלאה יותר — הנכס חזק יותר. &quot;—&quot; = שכבה שלא נבדקה אוטומטית.</figcaption>
                </figure>
                <div className="stack" style={{ "--gap": "14px" } as React.CSSProperties}>
                  <div className="panel tight stack" style={{ "--gap": "10px" } as React.CSSProperties}>
                    <b>מצב הבדיקות</b>
                    <StatusDonut issues={r.status.issues} attention={r.status.attention} ok={r.status.ok} />
                  </div>
                  <div className="panel tight stack" style={{ "--gap": "10px" } as React.CSSProperties}>
                    <b>ציון לפי שכבה</b>
                    {r.layers.map((l) => {
                      const meta = LAYERS.find((x) => x.id === l.id)!;
                      return (
                        <div key={l.id} className="layer-row" title={`${meta.question} · ${CONF[l.confidence]}`}>
                          <span>{l.title} <span className="muted" style={{ fontSize: 11 }}>({Math.round(meta.weight * 100)}%)</span></span>
                          <span className="bar"><i style={{ width: `${l.confidence === "none" ? 0 : l.score}%`, background: scoreColor(l.score) }} /></span>
                          <b>{l.confidence === "none" ? "—" : l.score}</b>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="proscons">
                <div className="panel tight stack" style={{ "--gap": "10px" } as React.CSSProperties}><b style={{ color: "var(--good)" }}>✓ בעד</b><ul>{r.pros.map((p) => <li key={p}>{p}</li>)}</ul></div>
                <div className="panel tight stack" style={{ "--gap": "10px" } as React.CSSProperties}><b style={{ color: "var(--bad)" }}>✕ נגד / לבירור</b><ul>{r.cons.length ? r.cons.map((p) => <li key={p}>{p}</li>) : <li className="muted">לא זוהו סוגיות מהותיות</li>}</ul></div>
              </div>

              {!shared && <FitPanel data={fitData(r)} />}

              <div className="stack" style={{ "--gap": "0px" } as React.CSSProperties} id="flags">
                <h3 className="sub-h">דגלים אדומים</h3>
                {r.redFlags.length ? r.redFlags.map((f) => (
                  <div key={f.code} className="finding">
                    <span className={`badge sev-${f.severity}`}><span className="dot" />{SEV_LABEL[f.severity]}</span>
                    <div className="stack" style={{ "--gap": "4px" } as React.CSSProperties}>
                      <b style={{ fontSize: 17 }}>{f.title}</b>
                      {unlocked ? <span className="soft" style={{ lineHeight: 1.65 }}>{f.detail}</span> : <span className="muted" style={{ fontSize: 14 }}>🔒 הפירוט, ההשפעה הכספית ומה לעשות — בתדריך המלא</span>}
                      <span><Src s={f.source} /></span>
                    </div>
                    {unlocked && f.action && <div className="act"><b style={{ color: "var(--text)" }}>מה לעשות: </b>{f.action}</div>}
                  </div>
                )) : <p className="soft">לא זוהו דגלים אדומים.</p>}
              </div>
            </Chapter>

            {/* ───── חומת תשלום ───── */}
            {!unlocked && (
              <section id="unlock" className="panel glow grid-bg stack" style={{ "--gap": "18px", padding: 32 } as React.CSSProperties}>
                <span className="eyebrow">התדריך המלא</span>
                <h2 className="display" style={{ fontSize: "clamp(26px, 3.4vw, 36px)" }}>אל תיכנסו למשא ומתן בלי המספרים. <span className="grad-text">199 ₪.</span></h2>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(230px, 100%), 1fr))", gap: "10px 22px", color: "var(--soft)", fontSize: 15 }}>
                  {["10 פרקים עם גרפים, מפות וסיכום פעולה לכל פרק", `שווי שוק וטווח הצעה מעסקאות אמת`, "מפת סביבה: תחבורה, חינוך, שירותים ומפגעים", `מפת ${r.plans.length} תוכניות בנייה סביב הבית`, `פירוט ${findingsAll.length} בדיקות + מה לעשות עם כל אחת`, `${r.sellerQuestions.length} שאלות למוכר, מוכנות לוואטסאפ`, "צ'קליסט לפני חתימה, מותאם לנכס", "PDF ממותג לסוכן או ללקוח"].map((x) => (
                    <span key={x}><b style={{ color: "var(--good)" }}>✓</b> {x}</span>
                  ))}
                </div>
                {t.askingPrice && <p className="soft" style={{ fontSize: 14 }}>להשוואה: 1% הנחה על הדירה הזו = <b style={{ color: "var(--text)" }}>{nis(t.askingPrice * 0.01)}</b>.</p>}
                <div style={{ maxWidth: 520 }}><CheckoutButton reportId={r.id} label="פתחו את התדריך המלא · 199 ₪" mock={mock} /></div>
                <div className="panel tight row" style={{ "--gap": "14px", justifyContent: "space-between", maxWidth: 720 } as React.CSSProperties}>
                  <div className="stack" style={{ "--gap": "4px", flex: "1 1 300px" } as React.CSSProperties}>
                    <b>רוצים גם את המסמכים הרשמיים? <span style={{ color: "var(--accent)" }}>449 ₪</span></b>
                    <span className="soft" style={{ fontSize: 14 }}>התדריך המלא + נסח טאבו, נסח רשם המשכונות, תשריט בית משותף, היתר ותיק בניין — מופקים ונשלחים למייל תוך 24 שעות (ימי עסקים).</span>
                  </div>
                  <CheckoutButton reportId={r.id} plan="docs" label="תדריך + מסמכים" compact mock={mock} />
                </div>
                <span className="muted" style={{ fontSize: 13 }}>תשלום מאובטח · חשבונית במייל · בלי מנוי</span>
              </section>
            )}

            {unlocked && (
              <>
                {/* ═════ 02 · מחיר ═════ */}
                <Chapter n={num("price")} id="price" ill="price" kicker="L-01 · L-07" title="מחיר, שוק והשקעה" sub="האם המחיר הוגן, איפה הוא עומד מול עסקאות אמת, ואיך מורידים אותו." score={sc("price")} summary={summarize(r, "price", ["price", "investment"])}>
                  {m ? (
                    <>
                      <PriceStrip r={r} />
                      <div className="tiles">
                        {[["בבניין", m.buildingPpsqm], ["ברחוב", m.streetPpsqm], ["באזור (חציון מנורמל)", m.areaMedianPpsqm], ["ממוצע עירוני", m.cityPpsqm], ["המחיר המבוקש", t.askingPrice && t.areaSqm ? Math.round(t.askingPrice / t.areaSqm) : undefined]]
                          .filter((x): x is [string, number] => !!x[1]).map(([k, v]) => (
                            <div key={k} className="tile"><span className="muted" style={{ fontSize: 13 }}>מחיר למ&quot;ר · {k}</span><span className="n" style={{ fontSize: 22 }}>{nis(v)}</span></div>
                          ))}
                      </div>
                      <div className="table-wrap">
                        <table className="t">
                          <caption className="sr-only">עסקאות השוואה</caption>
                          <thead><tr><th scope="col">כתובת</th><th scope="col">מועד</th><th scope="col">חד׳</th><th scope="col">מ&quot;ר</th><th scope="col">קומה</th><th scope="col">מחיר</th><th scope="col">למ&quot;ר</th><th scope="col">למ&quot;ר מנורמל</th><th scope="col">מקור</th></tr></thead>
                          <tbody>{r.comparables.map((c) => (
                            <tr key={c.address + c.date + c.price}>
                              <th scope="row" style={{ fontWeight: 500 }}>{c.address}</th><td>{c.date}</td><td>{c.rooms || "—"}</td><td>{c.areaSqm}</td><td>{c.floor ?? "—"}</td>
                              <td className="num">{nis(c.price)}</td><td className="num">{nis(c.price / c.areaSqm)}</td><td className="num"><b>{c.adjPpsqm ? nis(c.adjPpsqm) : "—"}</b></td><td><Src s={c.source} /></td>
                            </tr>
                          ))}</tbody>
                        </table>
                      </div>
                      <div className="viz-duo">
                        {m.trend && m.trend.length > 1 ? <div className="panel tight stack" style={{ "--gap": "6px" } as React.CSSProperties}>
                          <b>מחיר ממוצע למ&quot;ר · {m.trend[0].year}–{m.trend[m.trend.length - 1].year}</b>
                          <TrendChart data={m.trend} label="מחיר למ״ר" />
                          <span className="muted" style={{ fontSize: 13 }}>{m.yoyPct != null && <>שנה אחרונה: {pct(m.yoyPct, 1)} · </>}{m.fiveYearPct != null && <>לאורך התקופה: {pct(m.fiveYearPct)}</>}</span>
                        </div> : <div className="panel tight stack" style={{ "--gap": "8px" } as React.CSSProperties}>
                          <b>מחיר למ&quot;ר בכל עסקה (מנורמל)</b>
                          <HBars rows={r.comparables.map((c) => ({ label: `${c.address.split(" ").slice(0, 2).join(" ")} · ${c.date}`, value: c.adjPpsqm ?? c.price / c.areaSqm, display: nis(c.adjPpsqm ?? c.price / c.areaSqm) }))} />
                        </div>}
                        <div className="stack" style={{ "--gap": "10px" } as React.CSSProperties}>
                          {([["שכר דירה משוער", m.rentMonthly ? `${nis(m.rentMonthly)} לחודש` : ""], ["תשואה ברוטו", m.grossYieldPct ? pct(m.grossYieldPct, 1) : ""], ["זמן מכירה ממוצע באזור", m.daysOnMarket ? `${m.daysOnMarket} ימים` : ""], ["נזילות", m.liquidity ? (m.liquidity === "high" ? "גבוהה" : m.liquidity === "medium" ? "בינונית" : "נמוכה") : ""], ["עסקאות בחישוב", m.compsCount ? String(m.compsCount) : ""], ["טווח שווי", `${nisShort(m.fairRange.low)} – ${nisShort(m.fairRange.high)}`]] as [string, string][]).filter(([, v]) => v).map(([k, v]) => (
                            <div key={k} className="panel tight row" style={{ justifyContent: "space-between" }}><span className="soft">{k}</span><b style={{ fontFamily: "var(--display)", fontSize: 18 }}>{v}</b></div>
                          ))}
                        </div>
                      </div>
                      {n ? <div className="panel tight stack nego" style={{ "--gap": "14px" } as React.CSSProperties}>
                        <b style={{ fontSize: 18 }}>תוכנית המשא ומתן שלכם</b>
                        <div className="nego-track" role="img" aria-label={`פתיחה ${nis(n.opening)}, יעד ${nis(n.high)}, עצירה ${nis(n.walkAway)}${t.askingPrice ? `, מבוקש ${nis(t.askingPrice)}` : ""}`}>
                          {(() => {
                            const pts = [["פתיחה", n.opening, "var(--accent)"], ["יעד", n.high, "var(--good)"], ["עצירה", n.walkAway, "var(--warn)"], ...(t.askingPrice ? [["מבוקש", t.askingPrice, "var(--bad)"]] : [])] as [string, number, string][];
                            const lo = Math.min(...pts.map((p) => p[1])) * 0.99, hi = Math.max(...pts.map((p) => p[1])) * 1.01;
                            return pts.map(([k, v, c]) => (
                              <span key={k} className="nego-pt" style={{ insetInlineStart: `${((v - lo) / (hi - lo)) * 100}%`, "--c": c } as React.CSSProperties}><i /><b>{k}</b><small>{nisShort(v)}</small></span>
                            ));
                          })()}
                        </div>
                        <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
                          <b>הטיעונים שלכם, לפי סדר חוזק</b>
                          <ol style={{ margin: 0, paddingInlineStart: 22, lineHeight: 1.8, color: "var(--soft)" }}>{r.negotiationArguments.map((a) => <li key={a}>{a}</li>)}</ol>
                        </div>
                        <p className="muted" style={{ fontSize: 13 }}>שמאי הבנק יקבע את בסיס המימון. כל שקל מעל השמאות יוצא מההון העצמי שלכם.</p>
                      </div> : <p className="muted" style={{ fontSize: 14 }}>הזינו מחיר מבוקש בעורך שלמטה כדי לקבל תוכנית משא ומתן: הצעת פתיחה, יעד ונקודת עצירה.</p>}
                    </>
                  ) : (
                    <div className="empty-state"><b>שווי השוק עוד לא חושב</b><span>{r.comparables.length >= 2 && !t.areaSqm ? `יש ${r.comparables.length} עסקאות השוואה — חסר רק שטח הדירה. הזינו שטח (מ"ר) בפרטי הנכס למטה ולחצו "עדכון התדריך".` : "הוסיפו 2 עסקאות השוואה או יותר מאתר רשות המסים, והפרק יתמלא: שווי, פער, גרף עסקאות ותוכנית משא ומתן."}</span></div>
                  )}
                  {x?.priceIndex && (
                    <div className="viz-card">
                      <h3>מדד מחירי הדירות · {x.priceIndex.region}</h3>
                      <p className="viz-sub">
                        שנה אחרונה: <b className="ltr">{x.priceIndex.yoy > 0 ? "+" : ""}{x.priceIndex.yoy}%</b>
                        {x.priceIndex.fiveY != null && <> · חמש שנים: <b className="ltr">{x.priceIndex.fiveY > 0 ? "+" : ""}{x.priceIndex.fiveY}%</b></>}
                        {x.priceIndex.region !== "כלל הארץ" && <> · כלל הארץ בשנה האחרונה: <span className="ltr">{x.priceIndex.nationalYoy > 0 ? "+" : ""}{x.priceIndex.nationalYoy}%</span></>}.
                        {" "}המגמה האזורית מראה לאן השוק נע — לא את מחיר הדירה הספציפית. מקור: הלמ&quot;ס, עדכון אחרון {x.priceIndex.latest.split("-").reverse().join("/")}.
                      </p>
                      <IndexTrend series={x.priceIndex.series} national={x.priceIndex.national} region={x.priceIndex.region} />
                    </div>
                  )}
                  <Findings list={[...fl("price").filter((f) => !f.code.startsWith("PRC-01")), ...fl("investment")]} />
                  {live && !shared && (
                    <div id="comps" className={`panel tight stack ${r.notChecked?.length ? "" : "no-print"}`} style={{ "--gap": "14px" } as React.CSSProperties}>
                      <h3 className="sub-h">{m ? "עסקאות השוואה ופרטי הנכס" : "➕ הוסיפו עסקאות השוואה — וקבלו שווי שוק"}</h3>
                      <CompsEditor reportId={r.id} address={t.normalizedAddress} city={t.city}
                        target={{ askingPrice: t.askingPrice, areaSqm: t.areaSqm, rooms: t.rooms, floor: t.floor, totalFloors: t.totalFloors, buildYear: t.buildYear, parking: t.parking, elevator: t.elevator }}
                        existing={r.comparables.map((c) => ({ address: c.address, date: c.date, rooms: c.rooms || undefined, areaSqm: c.areaSqm, floor: c.floor, price: c.price }))} />
                      {r.notChecked && r.notChecked.length > 0 && (
                        <div className="stack" style={{ "--gap": "6px" } as React.CSSProperties}>
                          <b>מה התדריך לא בודק אוטומטית</b>
                          <ul style={{ margin: 0, paddingInlineStart: 20, lineHeight: 1.8, color: "var(--soft)" }}>{r.notChecked.map((x) => <li key={x}>{x}</li>)}</ul>
                        </div>
                      )}
                    </div>
                  )}
                </Chapter>

                {/* ═════ 03 · תכנון ═════ */}
                <Chapter n={num("planning")} id="planning" ill="planning" kicker="L-02" title="מה בונים סביב הבית" sub="מה הולכים לבנות סביב הבית: כל תוכנית מאושרת, מופקדת ובתכנון ברדיוס 500 מ', תשתיות לאומיות, ייעודי קרקע ומבנים לשימור — על תצלום אוויר." score={sc("planning")} summary={summarize(r, "planning", ["planning"])}>
                  {r.plans.length > 0 && (
                    <>
                      <div className="stage-stats">
                        {(["approved", "deposit", "planning", "national"] as PlanStage[]).map((st) => {
                          const list = staged.filter((x) => x.stage === st);
                          if (!list.length && st === "national") return null;
                          const u = list.reduce((a, x) => a + unitsOf(x.p), 0);
                          return (
                            <div key={st} className="stage-stat" style={{ "--c": STAGE[st].color } as React.CSSProperties}>
                              <b className="display">{list.length}</b>
                              <span>{st === "national" ? "תשתיות לאומיות" : `תוכניות ${STAGE[st].label === "בתכנון" ? "בתכנון" : STAGE[st].label === "בהפקדה" ? "בהפקדה" : "מאושרות"}`}</span>
                              <small>{u ? `+${u.toLocaleString("he-IL")} יח"ד` : list.length ? (Math.min(...list.map((x) => x.p.distanceM)) < 5 ? "הנכס בתוך תחום התוכנית" : `הקרובה ${Math.min(...list.map((x) => x.p.distanceM))} מ'`) : "—"}</small>
                            </div>
                          );
                        })}
                      </div>
                      <SatMap mode="plans" lat={t.lat} lng={t.lng} plans={r.plans} label={`${t.normalizedAddress}, ${t.city}`} height={560} />
                      <p className="muted" style={{ fontSize: 13.5 }}>כל פוליגון הוא הקו הכחול של תוכנית אמיתית ממינהל התכנון, בצבע לפי השלב שלה. לחצו על תוכנית לפרטים ולקישור למבא&quot;ת; לחצו על שלב במקרא כדי להסתיר או להציג אותו.</p>

                      <h3 className="sub-h">מה בדרך, לפי שלב</h3>
                      <ol className="pipeline" aria-label="תוכניות לפי שלב: מתכנון לאישור">
                        {stageOrder.map((st) => {
                          const list = staged.filter((x) => x.stage === st).sort((a, b) => a.p.distanceM - b.p.distanceM);
                          return (
                            <li key={st} className="pipe-col" style={{ "--c": STAGE[st].color } as React.CSSProperties}>
                              <div className="pipe-head"><b>{STAGE[st].label}</b><span>{list.length}</span></div>
                              <p className="pipe-sub">{STAGE[st].long}</p>
                              {list.length ? list.slice(0, 5).map(({ p }) => (
                                <div key={p.id + p.name} className="pipe-card">
                                  <b>{p.name}</b>
                                  <span>{KIND_LABEL[p.kind] ?? p.kind} · {p.distanceM ? `${p.distanceM} מ'` : "הבניין בתחום"}{unitsOf(p) ? ` · +${unitsOf(p)} יח"ד` : ""}</span>
                                </div>
                              )) : <span className="muted" style={{ fontSize: 13 }}>אין תוכניות בשלב הזה ברדיוס</span>}
                              {list.length > 5 && <span className="muted" style={{ fontSize: 13 }}>ועוד {list.length - 5} — ברשימה המלאה למטה</span>}
                            </li>
                          );
                        })}
                      </ol>
                      <div className="viz-duo">
                        <div className="panel tight stack" style={{ "--gap": "10px" } as React.CSSProperties}><b>מה בונים, לפי סוג</b><HBars rows={planKinds.map(([k, v]) => ({ label: KIND_LABEL[k] ?? k, value: v }))} /></div>
                        <div className="panel tight stack" style={{ "--gap": "10px" } as React.CSSProperties}><b>בכמה מרחק</b><HBars color="var(--navy, #0a2540)" rows={[["עד 100 מ'", 100], ["100–250 מ'", 250], ["250–500 מ'", 500], ["מעבר ל-500 מ'", 99999]].map(([l, mx], i, arr) => ({ label: String(l), value: r.plans.filter((p) => p.distanceM <= Number(mx) && p.distanceM > (i ? Number(arr[i - 1][1]) : -1)).length }))} /></div>
                      </div>
                    </>
                  )}
                  {x?.landUse && (
                    <div className="viz-card">
                      <h3>מה מותר לבנות סביב הבית</h3>
                      <p className="viz-sub">ייעודי הקרקע בתוכניות המאושרות ברדיוס {x.landUse.radius} מ'.{x.landUse.atHome && <> המגרש עצמו: <b>{x.landUse.atHome}</b>.</>} כל ריבוע במפה הוא נקודת דגימה; הכיסוי של המאגר כאן — {x.landUse.coverage}% מהשטח.</p>
                      <div className="viz-pair">
                        <Pie label="ייעודי קרקע" slices={x.landUse.slices.map((sl) => ({ label: sl.label, value: sl.pct, color: LU_COLOR[sl.group] }))} center={{ value: `${x.landUse.slices[0]?.pct ?? 0}%`, label: x.landUse.slices[0]?.label ?? "" }} />
                        {x.landUse.coverage >= 20 ? <LandUseMap cells={x.landUse.cells} lat={t.lat} lng={t.lng} radius={x.landUse.radius} />
                          : <p className="muted" style={{ fontSize: 13.5, lineHeight: 1.6 }}>רק {x.landUse.coverage}% מהשטח כאן מכוסה בתוכניות מקוונות במאגר, ולכן לא מוצגת מפה. האחוזים בטבעת מחושבים מתוך השטח המכוסה בלבד.</p>}
                      </div>
                    </div>
                  )}
                  <Findings list={fl("planning")} />
                  {r.plans.length > 0 && (
                    <details className="acc print-hide">
                      <summary><b>כל {r.plans.length} התוכניות</b><span className="muted" style={{ fontSize: 13 }}>מספר, סטטוס, מרחק ומה זה אומר</span></summary>
                      <div className="acc-body stack" style={{ "--gap": "10px" } as React.CSSProperties}>
                        {r.plans.map((p) => (
                          <div key={p.id + p.name} className="plan-row">
                            <span className={`badge ${p.impact === "positive" ? "sev-positive" : p.impact === "negative" ? "sev-warning" : "sev-watch"}`}>{p.impact === "positive" ? "↑ משביח" : p.impact === "negative" ? "↓ פוגע" : "↕ מעורב"}</span>
                            <div className="stack" style={{ "--gap": "3px" } as React.CSSProperties}>
                              <b>{p.name} <span className="mono muted" style={{ fontSize: 11 }}>{p.id}</span></b>
                              {p.meaning && <span className="soft" style={{ fontSize: 14, lineHeight: 1.55 }}>{p.meaning}</span>}
                              <span className="muted" style={{ fontSize: 12 }}>{p.status} · {p.distanceM ? `${p.distanceM} מ'` : "הבניין בתוך התוכנית"}{p.eta ? ` · צפי: ${p.eta}` : ""} · <Src s={p.source} /></span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </Chapter>

                {/* ═════ 04 · שכונה ═════ */}
                <Chapter n={num("area")} id="area" ill="neighborhood" kicker="L-06" title="השכונה על המפה" sub={r.demo ? "מפת סביבה להמחשה (נתוני דמו)." : "כל נקודה על המפה היא מקום אמיתי ממאגרי משרד התחבורה, משרד החינוך, המשרד להגנת הסביבה ו-OpenStreetMap."} score={sc("neighborhood")} summary={summarize(r, "neighborhood", ["neighborhood"])}>
                  {pois.length > 0 && <SatMap mode="area" lat={t.lat} lng={t.lng} pois={pois} label={`${t.normalizedAddress}, ${t.city}`} />}
                  {pois.length > 0 && <details className="acc print-hide"><summary><b>מפה סכמטית עם טבעות הליכה</b><span className="muted" style={{ fontSize: 13 }}>אותם מקומות, בלי תצלום — נוח להשוואת מרחקים</span></summary><div className="acc-body"><PoiMap lat={t.lat} lng={t.lng} pois={pois} plans={r.plans} label={`${t.normalizedAddress}, ${t.city}`} /></div></details>}
                  {proxRows.length > 0 && (
                    <div className="panel tight stack" style={{ "--gap": "8px" } as React.CSSProperties}>
                      <b>כמה רחוק הולכים · השירות הקרוב מכל סוג</b>
                      <Proximity rows={proxRows} />
                      {railFinding && !proxRows.some((x) => x.label.startsWith("רכבת")) && <span className="muted" style={{ fontSize: 13 }}>{railFinding.title}</span>}
                    </div>
                  )}
                  {r.areaScores && (
                    <div className="tiles">
                      {r.areaScores.map((a) => {
                        const d = a.national != null ? Math.round((a.score - a.national) * 10) / 10 : null;
                        const c = a.score >= 7 ? "var(--good)" : a.score >= 5 ? "var(--accent)" : a.score >= 3.5 ? "var(--warn)" : "var(--bad)";
                        return (
                          <div key={a.key} className="tile">
                            <div className="row" style={{ justifyContent: "space-between" }}><span style={{ fontWeight: 600 }}><span aria-hidden="true">{a.icon}</span> {a.label}</span><span className="n" style={{ color: c }}>{a.score.toFixed(1)}</span></div>
                            <div className="bar"><i style={{ width: `${a.score * 10}%`, background: c }} /></div>
                            {d != null && <span style={{ fontSize: 12, color: d >= 0 ? "var(--good)" : "var(--bad)", fontWeight: 600 }}>{d >= 0 ? "▲" : "▼"} <span className="ltr">{Math.abs(d).toFixed(1)}</span> {d >= 0 ? "מעל" : "מתחת ל"}ממוצע ארצי ({a.national})</span>}
                            <span className="muted" style={{ fontSize: 12, lineHeight: 1.5 }}>{a.highlights.join(" · ")}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {pois.length > 5 && (() => {
                    const g = (k: string[]) => pois.filter((p) => k.includes(p.kind) && p.d <= 800).length;
                    const slices = [{ label: "תחבורה ציבורית", value: g(["bus", "rail", "lrt", "brt"]) }, { label: "חינוך", value: g(["school", "kinder"]) },
                      { label: "פארקים", value: g(["park"]) }, { label: "בריאות", value: g(["clinic"]) }, { label: "קניות", value: g(["shop"]) }, { label: "מקלטים", value: g(["shelter"]) }];
                    const tot = slices.reduce((a, b) => a + b.value, 0);
                    return tot > 0 && (
                      <div className="viz-card">
                        <h3>מה יש במרחק 800 מ'</h3>
                        <p className="viz-sub">{tot} מקומות ממופים סביב הבית, לפי סוג. כך נראה היום-יום: כמה מהסביבה זה תחבורה, חינוך ושירותים.</p>
                        <Pie label="הרכב השירותים" slices={slices} unit=" מקומות" center={{ value: String(tot), label: "מקומות" }} />
                      </div>
                    );
                  })()}
                  <Findings list={fl("neighborhood")} />
                </Chapter>

                {/* ═════ 05 · סביבה ═════ */}
                <Chapter n={num("environment")} id="environment" ill="environment" kicker="L-04" title="סביבה ובריאות" sub="מה יש באוויר ובסביבה הקרובה: אנטנות ומדידות קרינה, תחנות דלק, תשתיות ותקן רעידות אדמה." score={sc("environment")} summary={summarize(r, "environment", ["environment"])}>
                  <div className="gauges">
                    {antennaPct && <Gauge value={Math.round(Number(antennaPct) * 10) / 10} max={100} unit="%" label="קרינה מאנטנה סמוכה" sub="מתוך סף הבריאות (מדידה רשמית)" color={Number(antennaPct) > 30 ? "var(--warn)" : "var(--good)"} />}
                    <Gauge value={pois.filter((p) => p.kind === "antenna" && p.d <= 250).length} max={8} label="אנטנות עד 250 מ'" color="var(--accent)" />
                    {nearestOf(r, ["fuel"]) != null && <Gauge value={Math.round(nearestOf(r, ["fuel"])!)} max={1000} unit=" מ'" label="תחנת הדלק הקרובה" sub="מתחת ל-150 מ' — לבדיקה" color={nearestOf(r, ["fuel"])! < 150 ? "var(--warn)" : "var(--good)"} />}
                    {t.buildYear && <FactTile value={String(t.buildYear)} label="שנת בנייה" sub={t.buildYear < 1980 ? "לפני תקן 413 (רעידות אדמה)" : "אחרי תקן 413"} icon={t.buildYear < 1980 ? "!" : "✓"} color={t.buildYear < 1980 ? "var(--warn)" : "var(--good)"} />}
                  </div>
                  {(x?.air || x?.elevationM != null || x?.pipes || x?.soil) && (
                    <div className="viz-pair">
                      {x?.air && (
                        <div className="viz-card">
                          <h3>איכות האוויר בחודש האחרון</h3>
                          <p className="viz-sub">מודל אזורי של Copernicus (CAMS) דרך Open-Meteo, מול הנחיות ארגון הבריאות העולמי.</p>
                          <AirBars rows={[{ label: "PM2.5", value: x.air.pm25, limit: WHO_LIMITS.pm25 }, { label: "PM10", value: x.air.pm10, limit: WHO_LIMITS.pm10 }, { label: "NO₂", value: x.air.no2, limit: WHO_LIMITS.no2 }, { label: "O₃", value: x.air.o3, limit: WHO_LIMITS.o3 }]} />
                        </div>
                      )}
                      <div className="gauges" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
                        {x?.elevationM != null && <FactTile value={`${x.elevationM} מ'`} label="מעל פני הים" sub={x.elevationM < 5 ? "נמוך — בדקו היסטוריית הצפות" : "Copernicus DEM"} icon={x.elevationM < 5 ? "!" : "✓"} color={x.elevationM < 5 ? "var(--warn)" : "var(--good)"} />}
                        {x?.pipes && <FactTile value={x.pipes.gasM != null ? `${x.pipes.gasM.toLocaleString("he-IL")} מ'` : "2 ק\"מ+"} label="לקו גז טבעי" sub="תמ&quot;א 37" icon={x.pipes.gasM != null && x.pipes.gasM <= 200 ? "!" : "✓"} color={x.pipes.gasM != null && x.pipes.gasM <= 200 ? "var(--warn)" : "var(--good)"} />}
                        {x?.soil && <FactTile value={String(x.soil.sites.length)} label="אתרי קרקע חשודים" sub="עד 500 מ'" icon={x.soil.sites.some((z) => z.d <= 150) ? "!" : "✓"} color={x.soil.sites.some((z) => z.d <= 150) ? "var(--warn)" : "var(--good)"} />}
                      </div>
                    </div>
                  )}
                  <Findings list={fl("environment")} />
                </Chapter>

                {/* ═════ 06 · ביטחון ═════ */}
                <Chapter n={num("security")} id="security" ill="security" kicker="L-05" title="ביטחון ומיגון" sub="זמן ההתגוננות באזור, ממ&quot;ד לפי שנת הבנייה, ומקלטים ציבוריים במרחק הליכה." score={sc("security")} summary={summarize(r, "security", ["security"])}>
                  <div className="gauges">
                    {Number.isFinite(alertSec) && <Gauge value={alertSec} max={180} unit=" שנ'" label="זמן התגוננות" sub="לפי אזור ההתרעה של פיקוד העורף" color={alertSec <= 30 ? "var(--bad)" : alertSec <= 60 ? "var(--warn)" : "var(--good)"} />}
                    {nearestOf(r, ["shelter"]) != null && <Gauge value={Math.round(nearestOf(r, ["shelter"])!)} max={400} unit=" מ'" label="המקלט הקרוב" sub="לפי OpenStreetMap" color="var(--accent)" />}
                    {t.mamad != null ? <FactTile value={t.mamad ? "יש ממ\"ד" : "אין ממ\"ד"} label="לפי מה שסימנתם" sub={t.buildYear ? `נבנה ${t.buildYear}` : "שנת בנייה לא הוזנה"} icon={t.mamad ? "✓" : "!"} color={t.mamad ? "var(--good)" : "var(--warn)"} /> : t.buildYear && <FactTile value={t.buildYear >= 1993 ? "יש ממ\"ד" : "אין ממ\"ד"} label={t.buildYear >= 1993 ? "צפוי לפי שנת הבנייה" : "כנראה — לפי שנת הבנייה"} sub={`חובת ממ"ד מ-1993 · נבנה ${t.buildYear}`} icon={t.buildYear >= 1993 ? "✓" : "!"} color={t.buildYear >= 1993 ? "var(--good)" : "var(--warn)"} />}
                  </div>
                  {x?.crime && (
                    <div className="viz-card">
                      <h3>פשיעה ב{x.crime.city} · נתוני משטרת ישראל</h3>
                      <p className="viz-sub">{x.crime.total.toLocaleString("he-IL")} תיקים נפתחו בעיר ב-{x.crime.year}. תיק הוא אירוע שדווח — לא בהכרח פשיעה ברחוב שלכם. מה שחשוב: המגמה, הסוג, והשוואת השכונה לשאר העיר.</p>
                      <div className="viz-pair">
                        <Pie label="סוגי עבירות" slices={x.crime.groups.map((g) => ({ label: g.label.replace(/^עבירות /, ""), value: g.n }))} unit=" תיקים" center={{ value: x.crime.total.toLocaleString("he-IL"), label: `תיקים ב-${x.crime.year}` }} />
                        <div className="stack" style={{ "--gap": "10px" } as React.CSSProperties}>
                          <b style={{ fontSize: 14 }}>תיקים בעיר לפי שנה</b>
                          <YearBars rows={x.crime.byYear.map((y) => ({ label: String(y.year), value: y.n }))} />
                        </div>
                      </div>
                      {x.crime.area && (
                        <div className="stack" style={{ "--gap": "4px", marginTop: 16 } as React.CSSProperties}>
                          <b style={{ fontSize: 14 }}>השכונה מול העיר · תיקים לאזור סטטיסטי ב-{x.crime.year}</b>
                          {[{ l: t.neighborhood ?? "השכונה", v: x.crime.area.perArea, c: x.crime.area.rankPct >= 80 ? "var(--warn)" : "#257de0" }, { l: "חציון העיר", v: x.crime.area.cityMedianPerArea, c: "#9aa7b5" }].map((b) => (
                            <div key={b.l} className="vs-bar"><span>{b.l}</span><span className="t"><i style={{ width: `${(b.v / Math.max(x.crime!.area!.perArea, x.crime!.area!.cityMedianPerArea)) * 100}%`, background: b.c }} /></span><b>{b.v}</b></div>
                          ))}
                          <span className="muted" style={{ fontSize: 12.5 }}>אזורים: {x.crime.area.names.join(" · ")}. השכונה גבוהה מ-{x.crime.area.rankPct}% מ-{x.crime.areas} האזורים בעיר.</span>
                        </div>
                      )}
                    </div>
                  )}
                  <Findings list={fl("security")} />
                </Chapter>

                {/* ═════ 07 · משפט ═════ */}
                <Chapter n={num("legal")} id="legal" ill="legal" kicker="L-03" title="משפט ורישום" sub="מה רשום על הנכס, ואילו מסמכים עורך הדין, השמאי והבנק יבקשו." score={sc("legal")} summary={summarize(r, "legal", ["legal"])}>
                  <Findings list={fl("legal")} />
                  <h3 className="sub-h">מסמכים רשמיים להשגה</h3>
                  <Docs r={r} />
                </Chapter>

                {/* ═════ 08 · בדק בית ═════ */}
                {r.inspection && (
                  <Chapter n={num("inspection")} id="inspection" ill="house" kicker="בדק בית" title="הבית עצמו" sub="התדריך בודק את מה שרשום. בדק בית הנדסי בודק את מה שבנוי — רטיבות, צנרת, חשמל ושלד." summary={summarize(r, "house", [])}>
                    <div className={`verdict ${r.inspection.risk === "high" ? "stop" : r.inspection.risk === "medium" ? "caution" : "go"}`}>
                      <span className="sicon" style={{ color: r.inspection.risk === "high" ? "var(--bad)" : r.inspection.risk === "medium" ? "var(--warn)" : "var(--good)" }}>{r.inspection.risk === "low" ? "✓" : "!"}</span>
                      <div className="stack" style={{ "--gap": "2px" } as React.CSSProperties}>
                        <b>רמת סיכון לליקויים נסתרים: {r.inspection.risk === "high" ? "גבוהה" : r.inspection.risk === "medium" ? "בינונית" : "נמוכה"}</b>
                        <span className="soft" style={{ fontSize: 14 }}>{r.inspection.why} עלות בדיקה לדירה בגודל הזה: {nis(r.inspection.cost.low)}–{nis(r.inspection.cost.high)} כולל מע&quot;מ.</span>
                      </div>
                    </div>
                    <div className="sys-grid">
                      {r.inspection.systems.map((x) => (
                        <div key={x.name} className="sys" style={{ "--c": x.risk === "high" ? "var(--bad)" : x.risk === "medium" ? "var(--warn)" : "var(--good)" } as React.CSSProperties}>
                          <div className="row" style={{ justifyContent: "space-between" }}><b>{x.name}</b><span className="sys-meter" aria-label={`סיכון ${x.risk}`}>{[0, 1, 2].map((i) => <i key={i} className={i <= (x.risk === "high" ? 2 : x.risk === "medium" ? 1 : 0) ? "on" : ""} />)}</span></div>
                          <span className="soft" style={{ fontSize: 14, lineHeight: 1.55 }}>{x.focus}</span>
                        </div>
                      ))}
                    </div>
                    <div className="viz-duo">
                      <div className="panel tight stack" style={{ "--gap": "8px" } as React.CSSProperties}>
                        <b>מה עלול להסתתר כאן</b>
                        <ul style={{ margin: 0, paddingInlineStart: 20, lineHeight: 1.7, color: "var(--soft)", fontSize: 15 }}>{r.inspection.hiddenRisks.map((h) => <li key={h}>{h}</li>)}</ul>
                        <b style={{ marginTop: 6 }}>בדיקות משלימות</b>
                        {r.inspection.addOns.map((a) => (
                          <div key={a.label} className="row" style={{ justifyContent: "space-between", fontSize: 14 }}><span className="soft">{a.recommended ? "★ " : ""}{a.label}</span><span className="num">{a.cost}</span></div>
                        ))}
                      </div>
                      <div className="panel tight stack" style={{ "--gap": "8px" } as React.CSSProperties}>
                        <b>תקציב תיקונים אפשרי</b>
                        <HBars color="var(--warn)" rows={r.inspection.repairBudget.map((x) => ({ label: `${x.item} · ${x.likelihood}`, value: x.high, display: `${nisShort(x.low)}–${nisShort(x.high)}` }))} />
                        <span className="muted" style={{ fontSize: 12 }}>טווחים אופייניים לפי גיל הבניין — לא הצעת מחיר.</span>
                      </div>
                    </div>
                  </Chapter>
                )}
              </>
            )}

            {/* ═════ עלות — לא בקישור משותף (פרטי מימון) ═════ */}
            {!shared && (
            <Chapter n={num("costs")} id="costs" ill="costs" kicker="כסף" title="עלות ומשכנתא" sub={`כמה העסקה עולה באמת, כמה הון עצמי צריך, ואם ההחזר החודשי בר-ביצוע. ${PURPOSE_LABEL[t.purpose]}.`} summary={unlocked ? summarize(r, "costs", []) : undefined}>
              {cost && <div className="panel tight stack" style={{ "--gap": "10px" } as React.CSSProperties}><b>לאן הולך הכסף · לפי {nis(priceForCost)}</b><CostSplit price={priceForCost} lines={cost.lines} /></div>}
              <div className="no-print"><CostCalculator defaultPrice={priceForCost || 2_500_000} purpose={t.purpose} equity={t.equity} income={t.monthlyIncome} monthly={r.monthly} renovation={reno} /></div>
              {priceForCost > 0 && <div className="no-print"><Scenarios price={priceForCost} purpose={t.purpose} equity={t.equity} income={t.monthlyIncome} renovation={reno} monthlyFixed={r.monthly ? r.monthly.vaad + r.monthly.insurance + r.monthly.maintenanceReserve : 0} fiveY={x?.priceIndex?.fiveY} region={x?.priceIndex?.region} /></div>}
              {cost && <div className="print-only tiles">
                {[["הון עצמי מינימלי", nis(cost.minEquity)], ["משכנתא", nis(cost.loan)], ["החזר חודשי משוער", nis(cost.payment)], ["ריבית כוללת לאורך ההלוואה", nis(cost.totalInterest)]].map(([k, v]) => <div key={k} className="tile"><span className="muted" style={{ fontSize: 13 }}>{k}</span><span className="n" style={{ fontSize: 22 }}>{v}</span></div>)}
              </div>}
            </Chapter>
            )}

            {/* ═════ מסמכים (בגרסה החינמית) ═════ */}
            {!unlocked && (
              <Chapter n={num("legal")} id="legal" ill="legal" kicker="לפני חתימה" title="מסמכים רשמיים להשגה" sub="המסמכים שעורך הדין, השמאי והבנק יבקשו — מאיפה משיגים, כמה עולה, ולמה זה חשוב.">
                <Docs r={r} />
              </Chapter>
            )}

            {/* ═════ תוכנית פעולה ═════ */}
            <Chapter n={num("action")} id="action" ill="action" kicker="מהתדריך למפתח" title={unlocked ? "תוכנית פעולה" : "הצעדים הבאים"} sub="מה שואלים, מה בודקים ובאיזה סדר." summary={unlocked ? summarize(r, "action", []) : undefined}>
              {unlocked && (
                <>
                  <h3 className="sub-h">שאלות למוכר</h3>
                  <SellerQuestions questions={r.sellerQuestions} address={`${t.normalizedAddress}, ${t.city}`} />
                  {!shared && <>
                  <h3 className="sub-h" id="visit">רשימה לביקור בדירה</h3>
                  <VisitList reportId={r.id} items={visitChecklist(r)} groups={VISIT_GROUPS} />
                  <h3 className="sub-h" id="checklist">צ&apos;קליסט לפני חתימה</h3>
                  <Checklist reportId={r.id} items={checklist(r)} phases={PHASES} />
                  </>}
                </>
              )}
              <h3 className="sub-h" id="steps">הצעדים הבאים</h3>
              <ol className="timeline" style={{ margin: 0, padding: 0 }}>
                {nextSteps(unlocked ? r : { ...r, negotiation: undefined }).map((s) => (
                  <li key={s.title}><b style={{ fontSize: 16 }}>{s.title}</b><p className="soft" style={{ fontSize: 15, lineHeight: 1.6, marginTop: 2 }}>{s.detail}</p></li>
                ))}
              </ol>
            </Chapter>

            {unlocked && !shared && (
              <>
                <Section id="chat" title="שאלו את התדריך" sub="אנליסט שמכיר כל מספר בתדריך הזה. עונה רק מהנתונים, עם מקור." className="no-print">
                  <div className="chat-panel"><Chat reportId={r.id} /></div>
                </Section>
                <SharePanel reportId={r.id} title={`תדריך הומינט · ${t.normalizedAddress}, ${t.city}`} />
                <section className="panel stack no-print" style={{ "--gap": "12px" } as React.CSSProperties}>
                  <b style={{ fontSize: 18 }}>🛰 מעקב שינויים סביב הנכס · 90 יום</b>
                  <p className="soft" style={{ fontSize: 15 }}>תוכנית חדשה, היתר בנייה או עסקה סמוכה — נעדכן אתכם במייל עד שתחליטו.</p>
                  <WatchForm reportId={r.id} />
                </section>
              </>
            )}

            {/* ───── מקורות ───── */}
            <Section id="sources" title="מקורות ומתודולוגיה">
              <CorrectionForm reportId={r.id} fields={chapters.map((c) => c.title)} />
              <div className="row" style={{ "--gap": "8px" } as React.CSSProperties}>{r.sources.map((s) => <Src key={s.id + s.name} s={s} />)}</div>
              {r.scanLog && r.scanLog.length > 0 && (
                <details className="acc" open>
                  <summary><b>יומן הסריקה של התדריך הזה</b><span className="muted" style={{ fontSize: 13 }}>{r.scanLog.filter((e) => e.ok).length} מתוך {r.scanLog.length} מקורות ענו · {new Date(r.createdAt).toLocaleString("he-IL")}</span></summary>
                  <div className="acc-body">
                    <table className="t scanlog">
                      <caption className="sr-only">יומן הסריקה</caption>
                      <thead><tr><th scope="col">מקור</th><th scope="col">תוצאה</th><th scope="col">זמן תגובה</th></tr></thead>
                      <tbody>{r.scanLog.map((e) => (
                        <tr key={e.id}><th scope="row" style={{ fontWeight: 600 }}><span aria-hidden="true" style={{ color: e.ok ? "var(--good)" : "var(--muted)" }}>{e.ok ? "✓" : "–"}</span> {e.label}</th><td>{e.summary}</td><td className="num">{e.ms < 1000 ? `${e.ms} מ"ש` : `${(e.ms / 1000).toFixed(1)} שנ'`}</td></tr>
                      ))}</tbody>
                    </table>
                  </div>
                </details>
              )}
              <div className="soft" style={{ fontSize: 14, lineHeight: 1.75 }}>
                <p><b>איך מחושב הציון:</b> כל שכבה מתחילה מבסיס ניטרלי ומשתנה לפי חומרת הממצאים (חיובי, לבדיקה, אזהרה, חוסם). ציון המחיר נגזר מהפער בין המחיר המבוקש לחציון עסקאות ההשוואה. הציון הכולל הוא ממוצע משוקלל של השכבות שנבדקו; ממצא חוסם משנה את ההמלצה ל&quot;עצרו&quot; בלי קשר לציון.</p>
                <p style={{ marginTop: 8 }}><b>נרמול עסקאות:</b> מחיר למ&quot;ר מותאם למועד העסקה ולהפרש הקומות.</p>
                <p style={{ marginTop: 8 }}>התדריך אינו שומת מקרקעין, חוות דעת משפטית, ייעוץ השקעות או בדיקה הנדסית. לפני חתימה — עורך דין, שמאי ובודק בית.</p>
              </div>
            </Section>
          </div>
        </div>
      </main>
      {!shared && <ShareFab title={`תדריך הומינט · ${t.normalizedAddress}, ${t.city}`} />}
      {!unlocked && <div className="mobile-cta"><a href="#unlock" className="btn">פתחו את התדריך המלא · 199 ₪</a></div>}
      <Footer />
    </>
  );
}

function Docs({ r }: { r: Report }) {
  return (
    <div className="stack" style={{ "--gap": "8px" } as React.CSSProperties}>
      {r.documents.map((d) => (
        <div key={d.name} className="doc">
          <span aria-hidden="true" className="doc-ic">📄</span>
          <div className="stack" style={{ "--gap": "3px" } as React.CSSProperties}>
            <b>{d.name} <span className={`count ${d.priority === "חובה" ? "bad" : d.priority === "רלוונטי לנכס הזה" ? "warn" : ""}`} style={{ marginInlineStart: 6 }}>{d.priority}</span></b>
            <span className="soft" style={{ fontSize: 14, lineHeight: 1.55 }}>{d.why}</span>
            <span className="muted" style={{ fontSize: 13 }}>{d.issuer} · {d.how}</span>
          </div>
          <div className="stack" style={{ "--gap": "4px", alignItems: "flex-end", textAlign: "left" } as React.CSSProperties}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>{d.cost}</span>
            {d.url && <a className="src" href={d.url} target="_blank" rel="noopener noreferrer">לשירות ↗</a>}
          </div>
        </div>
      ))}
    </div>
  );
}
