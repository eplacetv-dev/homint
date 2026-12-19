// מנוע תשובות מקומי ל"שאלו את התדריך" — עובד בלי מפתח AI.
// מזהה את נושא השאלה ועונה רק מנתוני התדריך, עם מקור.
import { costBreakdown, nis, pct, PURPOSE_LABEL } from "./finance";
import type { Finding, LayerId, Report } from "./types";

const TOPICS: { re: RegExp; answer: (r: Report) => string }[] = [
  { re: /מחיר|שווה|יקר|זול|הוגן|שמא|הצעה|לשלם|מיקוח|משא ומתן|להציע/, answer: (r) => {
    const m = r.market, n = r.negotiation;
    if (!m) return "אין בתדריך הזה עסקאות השוואה, ולכן אין הערכת שווי. מומלץ להזמין שמאי.";
    return [
      `שווי שוק משוער: ${nis(m.fairPrice)} (טווח ${nis(m.fairRange.low)}–${nis(m.fairRange.high)}), לפי חציון מנורמל של ${nis(m.areaMedianPpsqm)} למ"ר ב-${r.comparables.length} עסקאות [רשות המסים].`,
      m.askingGapPct != null ? `המחיר המבוקש ${m.askingGapPct > 0 ? "גבוה" : "נמוך"} ב-${pct(Math.abs(m.askingGapPct))} מהשוק.` : "",
      n ? `אסטרטגיה: פתחו ב-${nis(n.opening)}, כוונו ל-${nis(n.low)}–${nis(n.high)}, ואל תעברו את ${nis(n.walkAway)}.` : "",
      r.negotiationArguments.length ? `הטיעונים החזקים שלכם: ${r.negotiationArguments.slice(0, 3).join(" ")}` : "",
    ].filter(Boolean).join("\n");
  } },
  { re: /מס|רכישה|עלות|עולה|הוצאות|עורך דין|תיווך|נלוות/, answer: (r) => {
    const price = r.negotiation?.high ?? r.target.askingPrice;
    if (!price) return "כדי לחשב עלות כוללת צריך מחיר. הזינו מחיר במחשבון שבתדריך.";
    const c = costBreakdown({ price, purpose: r.target.purpose, withBroker: true });
    return `במחיר ${nis(price)} כ${PURPOSE_LABEL[r.target.purpose]}:\n` + c.lines.map((l) => `• ${l.label}: ${nis(l.amount)}`).join("\n") +
      `\nסה"כ עלויות נלוות: ${nis(c.closing)} · עלות כוללת: ${nis(c.totalCost)} [מדרגות מס רכישה 2025–2027, רשות המסים].`;
  } },
  { re: /משכנתא|הון עצמי|החזר|מימון|בנק|הלוואה|ריבית/, answer: (r) => {
    const price = r.negotiation?.high ?? r.target.askingPrice;
    if (!price) return "הזינו מחיר במחשבון המימון שבתדריך.";
    const c = costBreakdown({ price, purpose: r.target.purpose, equity: r.target.equity, monthlyIncome: r.target.monthlyIncome, withBroker: true });
    return [
      `מימון מקסימלי ל${PURPOSE_LABEL[r.target.purpose]}: ${pct(c.maxLtv)} משווי הנכס [בנק ישראל].`,
      `הון עצמי מינימלי כולל עלויות נלוות: ${nis(c.minEquity)}.`,
      `בהלוואה של ${nis(c.loan)} ל-${c.years} שנה בריבית ${pct(c.rate, 1)}: החזר של כ-${nis(c.payment)} בחודש.`,
      c.incomeRatio != null ? `זה ${pct(c.incomeRatio)} מההכנסה שהזנתם — ${c.incomeRatio <= 0.3 ? "נוח" : c.incomeRatio <= 0.4 ? "גבולי; הבנק יאשר אבל זה מתוח" : "גבוה מדי; הבנקים מגבילים ל-40%–50%"}.` : `הכנסה נטו מומלצת למשק הבית: ${nis(c.minIncomeFor35)} לפחות.`,
    ].join("\n");
  } },
  { re: /תכנון|תוכנית|התחדשות|פינוי|תמ"?א|מגדל|היטל|לבנות|בנייה/, answer: (r) => r.plans.length
    ? r.plans.map((p) => `• ${p.name} (${p.status}, ${p.distanceM} מ') — ${p.meaning ?? ""} [${p.source.name}]`).join("\n") + layerText(r, "planning")
    : "לא נמצאו תוכניות ברדיוס 500 מ' [מינהל התכנון]." },
  { re: /ממ"?ד|מקלט|אזעק|מיגון|ביטחון|טיל/, answer: (r) => layerText(r, "security", true) },
  { re: /רעש|אנטנה|קרינה|רעידת|סייסמ|זיהום|סביבה|הצפ/, answer: (r) => layerText(r, "environment", true) },
  { re: /טאבו|משפט|בעלות|הערת|ירושה|חריג|היתר|רישום|עורך/, answer: (r) => layerText(r, "legal", true) },
  { re: /בית ספר|גן|חינוך|ילדים|שכונה|תחבורה|רכבת|חניה|מעלית|שכנים/, answer: (r) => layerText(r, "neighborhood", true) },
  { re: /השקעה|תשואה|שכירות|להשכיר|עתיד|יעלה|ירד|מגמה|נזיל/, answer: (r) => r.market
    ? `שכר דירה משוער ${nis(r.market.rentMonthly ?? 0)} — תשואה ברוטו ${pct(r.market.grossYieldPct ?? 0, 1)}. מחירים באזור: ${pct(r.market.fiveYearPct ?? 0)} ב-5 שנים, ${pct(r.market.yoyPct ?? 0, 1)} בשנה האחרונה. זמן מכירה ממוצע ${r.market.daysOnMarket} ימים [רשות המסים, הלמ"ס].` + layerText(r, "investment")
    : layerText(r, "investment", true) },
  { re: /בדק בית|ליקוי|רטיבות|נזיל|צנרת|חשמל|שיפוץ|סדק|מהנדס/, answer: (r) => r.inspection
    ? `סיכון לליקויים נסתרים: ${r.inspection.risk === "high" ? "גבוה" : r.inspection.risk === "medium" ? "בינוני" : "נמוך"}. ${r.inspection.why}\nעלות בדק בית: ${nis(r.inspection.cost.low)}–${nis(r.inspection.cost.high)}.\nמערכות בסיכון גבוה: ${r.inspection.systems.filter((x) => x.risk === "high").map((x) => x.name).join(", ") || "אין"}.\nתקציב תיקונים אפשרי: ${r.inspection.repairBudget.map((x) => `${x.item} ${nis(x.low)}–${nis(x.high)}`).join("; ")} [הערכת הומינט לפי גיל הבניין].\nמזמינים אחרי הסכמה עקרונית על המחיר ולפני החתימה.`
    : "אין בתדריך תוכנית בדק בית לנכס הזה." },
  { re: /מסמך|מסמכים|נסח|תשריט|גרמושקה|טופס 4|משכונות/, answer: (r) => "המסמכים שכדאי להשיג:\n" + r.documents.map((d) => `• ${d.name} (${d.priority}) — ${d.issuer}, ${d.cost}. ${d.why}`).join("\n") },
  { re: /חודשי|ארנונה|ועד|תחזוקה|ביטוח/, answer: (r) => r.monthly
    ? `עלויות חודשיות משוערות (בלי משכנתא): ארנונה ${nis(r.monthly.arnona)}, ועד בית ${nis(r.monthly.vaad)}, ביטוחים ${nis(r.monthly.insurance)}, רזרבה לתחזוקה ${nis(r.monthly.maintenanceReserve)}. סה"כ כ-${nis(r.monthly.arnona + r.monthly.vaad + r.monthly.insurance + r.monthly.maintenanceReserve)} [צו הארנונה העירוני; הערכת הומינט].`
    : "אין בתדריך נתוני עלויות חודשיות." },
  { re: /לקנות|כדאי|להתקדם|המלצה|דעתך|שורה תחתונה|סיכון|דגל/, answer: (r) => [
    `ההמלצה: ${r.verdict} (ציון ${r.overallScore}/100).`,
    r.pros.length ? `בעד: ${r.pros.slice(0, 3).join("; ")}.` : "",
    r.cons.length ? `נגד: ${r.cons.slice(0, 3).join("; ")}.` : "",
    r.verdictChangers.length ? `מה ישנה את ההמלצה: ${r.verdictChangers.join("; ")}.` : "",
  ].filter(Boolean).join("\n") },
];

function layerText(r: Report, id: LayerId, standalone = false): string {
  const l = r.layers.find((x) => x.id === id);
  if (!l) return "";
  const lines = l.findings.map((f: Finding) => `• ${f.title}${f.detail ? ` — ${f.detail}` : ""}${f.action ? ` מה לעשות: ${f.action}` : ""} [${f.source.name}]`);
  return (standalone ? "" : "\n") + `${l.title} — ציון ${l.score}. ${l.bottomLine}\n` + lines.join("\n");
}

export function answerLocally(r: Report, question: string): string {
  const hits = TOPICS.filter((t) => t.re.test(question)).slice(0, 2);
  if (!hits.length)
    return "לא מצאתי בתדריך מידע שעונה ישירות על השאלה. נסו לשאול על: מחיר והצעה, עלויות ומס רכישה, משכנתא, תכנון, מיגון, רעש, מצב משפטי, שכונה או השקעה.";
  return hits.map((h) => h.answer(r)).join("\n\n") + "\n\n(התשובה מבוססת על נתוני התדריך בלבד. אינה ייעוץ שמאי, משפטי או פיננסי.)";
}
