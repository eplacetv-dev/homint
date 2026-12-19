// סיכום לכל פרק בתדריך: שורה תחתונה, טון, והמלצות ליישום / בדיקה — נגזר מהממצאים בנכס, ומשלים בכללי אצבע מקצועיים.
import { nis, pct } from "./finance";
import type { Finding, LayerId, Report } from "./types";

export type Tone = "good" | "warn" | "bad" | "neutral";
export interface ChapterSummary { bottomLine: string; tone: Tone; actions: string[]; checks: string[] }

const BAD: Finding["severity"][] = ["critical", "warning"];
const toneFromScore = (s: number | null): Tone => (s == null ? "neutral" : s >= 70 ? "good" : s >= 50 ? "warn" : "bad");
const uniq = (a: (string | undefined | false)[]) => [...new Set(a.filter((x): x is string => !!x && x.trim().length > 0))];

/** בדיקות מקצועיות שתמיד כדאי לעשות בפרק — גם כשהנתונים נקיים */
const DEFAULT_CHECKS: Record<string, string[]> = {
  price: ["הזמינו שמאי מקרקעין מטעמכם אם הפער מהשוק עולה על 5%", "בדקו שהעסקאות להשוואה דומות באמת: גודל, קומה, מעלית, מצב הדירה", "קבלו אישור עקרוני למשכנתא — שמאי הבנק קובע את בסיס המימון"],
  planning: ["פתחו את התוכניות הסמוכות במבא\"ת וקראו את ההוראות (גובה, ייעוד, יח\"ד)", "שאלו במחלקת רישוי בעירייה על בקשות להיתר במגרשים הצמודים", "דרשו בחוזה: היטל השבחה בגין תוכניות שאושרו לפני החתימה — על המוכר"],
  neighborhood: ["בקרו בשכונה בבוקר, בשעת שיא ובלילה", "בדקו מול מחלקת החינוך לאיזה אזור רישום שייכת הכתובת", "בדקו את קווי האוטובוס בפועל (תדירות ויעדים) באפליקציית תחבורה"],
  environment: ["אם יש אנטנה עד 100 מ' — הזמינו מדידת קרינה מבודק מוסמך (כ-500–900 ₪)", "בדקו רעש עם החלונות פתוחים, בחדר השינה", "שאלו את השכנים על ריחות, רעש לילה וחניה"],
  security: ["אתרו את המקלט הציבורי הקרוב באפליקציית העירייה ובדקו שהוא פתוח ונגיש", "שאלו את ועד הבית אם יש מקלט בבניין ומי מחזיק במפתח", "בבניין ללא ממ\"ד — בדקו אם יש תוכנית תמ\"א 38 שתוסיף ממ\"דים"],
  legal: ["הזמינו נסח טאבו עדכני (באתר רשם המקרקעין, כ-20 ₪) לפני כל מקדמה", "עורך דין מקרקעין מטעמכם יבדוק הערות אזהרה, משכנתאות ועיקולים", "השוו את תשריט הבית המשותף והיתר הבנייה למצב בפועל (מרפסות סגורות, חדרים שנוספו)"],
  investment: ["בנו תרחיש שמרני: עליית מחירים 0% ותשואה נטו לאחר הוצאות", "בדקו ביקוש לשכירות בפועל: כמה מודעות דומות פעילות ולכמה זמן"],
  house: ["הזמינו בדק בית הנדסי אחרי הסכמה על המחיר ולפני החתימה", "בקשו מהמוכר חשבונות אחרונים: ארנונה, ועד בית, חשמל ומים", "הכניסו לחוזה רשימת תיקונים מוסכמת עם מועד"],
  costs: ["הוסיפו רזרבה של 2–3% מהמחיר להוצאות בלתי צפויות", "השוו לפחות 3 הצעות משכנתא (או יועץ משכנתאות)", "ודאו שההחזר החודשי לא עולה על 30%–35% מההכנסה הפנויה"],
  action: ["אל תעבירו מקדמה לפני בדיקת נסח טאבו ועורך דין", "תעדו כל הבטחה של המוכר בכתב ובחוזה"],
};

export function summarize(r: Report, chapter: string, layerIds: LayerId[]): ChapterSummary {
  const layers = r.layers.filter((l) => layerIds.includes(l.id));
  const findings = layers.flatMap((l) => l.findings);
  const bad = findings.filter((f) => BAD.includes(f.severity));
  const watch = findings.filter((f) => f.severity === "watch");
  const scored = layers.filter((l) => l.confidence !== "none");
  const score = scored.length ? Math.round(scored.reduce((s, l) => s + l.score, 0) / scored.length) : null;
  const tone: Tone = bad.some((f) => f.severity === "critical") ? "bad" : bad.length ? (toneFromScore(score) === "good" ? "warn" : toneFromScore(score)) : toneFromScore(score);
  const actions = uniq([...bad, ...watch].map((f) => f.action)).slice(0, 5);
  let bottomLine = layers.map((l) => l.bottomLine).filter(Boolean).join(" ");

  if (chapter === "price") {
    const m = r.market;
    if (m && r.target.askingPrice && m.askingGapPct != null) {
      bottomLine = m.askingGapPct > 0.04 ? `המחיר המבוקש גבוה ב-${pct(m.askingGapPct, 1)} משווי השוק (${nis(m.fairPrice)}). יש מקום למשא ומתן אמיתי.`
        : m.askingGapPct > 0.01 ? `המחיר קרוב לשוק עם פער קטן (${pct(m.askingGapPct, 1)}). אפשר לבקש הנחה מתונה.`
        : `המחיר המבוקש בטווח השוק או מתחתיו. הזדמנות — ובדיוק לכן כדאי לבדוק שאין סיבה נסתרת.`;
      if (r.negotiation) actions.unshift(`פתחו ב-${nis(r.negotiation.opening)}, כוונו ל-${nis(r.negotiation.high)}, ועצרו ב-${nis(r.negotiation.walkAway)}.`);
    } else if (!m) bottomLine = "שווי השוק עוד לא חושב. הוסיפו 2 עסקאות השוואה או יותר מ-nadlan.gov.il כדי לקבל שווי, פער וטווח הצעה.";
  }
  if (chapter === "costs") {
    bottomLine = "המחיר על המודעה הוא רק ההתחלה: מס רכישה, עורך דין, תיווך, שמאי ובדק בית מוסיפים בדרך כלל 3%–10% — והון עצמי נדרש לפי מגבלות בנק ישראל.";
  }
  if (chapter === "house" && r.inspection) {
    bottomLine = `סיכון לליקויים נסתרים: ${r.inspection.risk === "high" ? "גבוה" : r.inspection.risk === "medium" ? "בינוני" : "נמוך"}. ${r.inspection.why}`;
    actions.push(...r.inspection.addOns.filter((a) => a.recommended).map((a) => `הוסיפו לבדיקה: ${a.label} (${a.cost})`));
  }
  if (chapter === "action") {
    bottomLine = r.verdict;
    actions.push(...r.verdictChangers);
  }
  if (!bottomLine) bottomLine = bad.length ? `${bad.length} ממצאים דורשים טיפול לפני התחייבות.` : "לא זוהו סוגיות מהותיות בפרק הזה.";
  if (layerIds.includes("legal") && layers.every((l) => l.confidence === "none")) bottomLine = "המצב המשפטי לא נבדק אוטומטית — אין מאגר פתוח לנסח טאבו. זה הצעד הראשון לפני כל מקדמה.";

  return { bottomLine, tone, actions: uniq(actions).slice(0, 6), checks: (DEFAULT_CHECKS[chapter] ?? []).filter((c) => !actions.includes(c)).slice(0, 3) };
}
