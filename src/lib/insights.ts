// תובנות נגזרות: ציוני סביבה מול ממוצע ארצי, תוכנית בדק בית ומסמכים רשמיים.
import type { DemoBundle } from "./demo-data";
import type { AreaScore, InspectionPlan, OfficialDoc, Target } from "./types";

const clamp10 = (n: number) => Math.max(0, Math.min(10, Math.round(n * 10) / 10));

/** ממוצעים ארציים (המחשה) — להשוואה בגובה העיניים, כמו בדוח שכונתי */
const NATIONAL = { education: 5.2, transit: 5.5, health: 6.3, safety: 6.5, environment: 7.0, investment: 5.2, walk: 6.0 };

export function areaScores(b: DemoBundle, fiveYearPct: number): AreaScore[] {
  const a = b.area, f = b.flags;
  const envHits = b.findings.filter((x) => x.layer === "environment" && (x.severity === "watch" || x.severity === "warning")).length;
  return [
    { key: "education", label: "חינוך", icon: "🎓", national: NATIONAL.education,
      score: clamp10(5.2 + a.meitzavDelta / 4 + (a.schools - 2) * 0.4 + (a.kindergartens > 15 ? 0.6 : 0)),
      highlights: [`${a.schools} בתי ספר יסודיים`, `${a.kindergartens} גנים`, `מיצ"ב ${a.meitzavDelta >= 0 ? "+" : ""}${a.meitzavDelta}`] },
    { key: "transit", label: "תחבורה", icon: "🚌", national: NATIONAL.transit,
      score: clamp10(3 + a.busStops / 5 + (15 - a.peakFreq) / 5 + (a.trainM < 1000 ? 1.5 : a.trainM < 2000 ? 0.6 : 0) + (f.transit ? 1 : 0)),
      highlights: [`${a.busStops} תחנות`, `כל ${a.peakFreq} דק'`, f.transit ? "מטרו/רק\"ל מתוכנן" : `רכבת ${(a.trainM / 1000).toFixed(1)} ק"מ`] },
    { key: "health", label: "בריאות", icon: "🏥", national: NATIONAL.health,
      score: clamp10(4 + a.clinics / 3 + a.pharmacies / 3), highlights: [`${a.clinics} מרפאות`, `${a.pharmacies} בתי מרקחת`] },
    { key: "safety", label: "ביטחון", icon: "🛡", national: NATIONAL.safety,
      score: clamp10((f.mamad ? 7 : 3.5) + a.sheltersNear * 0.35 - a.crimeDelta / 25),
      highlights: [f.mamad ? "ממ\"ד בדירה" : "ללא ממ\"ד", `${a.sheltersNear} מקלטים ב-300 מ'`, `פשיעה ${a.crimeDelta >= 0 ? "+" : ""}${a.crimeDelta}%`] },
    { key: "environment", label: "סביבה", icon: "🌿", national: NATIONAL.environment,
      score: clamp10(9 - envHits * 1.1 - (a.nightDb >= 55 ? 1 : 0) + (a.parkM < 300 ? 0.6 : 0)),
      highlights: [envHits ? `${envHits} מפגעים לבדיקה` : "ללא מפגעים", `לילה ${a.nightDb} dB`, `גינה ${a.parkM} מ'`] },
    { key: "walk", label: "הליכתיות ושירותים", icon: "🚶", national: NATIONAL.walk,
      score: clamp10(a.walkScore / 10), highlights: [`Walk Score ${a.walkScore}`] },
    { key: "investment", label: "השקעה", icon: "📈", national: NATIONAL.investment,
      score: clamp10(4 + fiveYearPct * 10 + (f.renewal ? 1.5 : 0) + (f.transit ? 1 : 0) - (f.road ? 0.6 : 0)),
      highlights: [f.renewal ? "התחדשות עירונית" : "ללא התחדשות פעילה", `${Math.round(fiveYearPct * 100)}% ב-5 שנים`] },
  ];
}

/** עלות בדק בית לפי שטח (מחירי שוק 2026, כולל מע"מ) */
function inspectionCost(area: number) {
  if (area <= 80) return { low: 1_500, high: 2_200 };
  if (area <= 130) return { low: 2_000, high: 2_800 };
  return { low: 2_800, high: 4_500 };
}

export interface InspectionCtx { renovatedRecently?: boolean; preSeismicCode?: boolean; balconyDeviation?: boolean; noisy?: boolean }

export function inspectionPlan(t: Target, c: InspectionCtx): InspectionPlan {
  const age = new Date().getFullYear() - (t.buildYear ?? 2000);
  const a = { renovatedRecently: !!c.renovatedRecently };
  const b = { flags: { preSeismicCode: !!c.preSeismicCode, balconyDeviation: !!c.balconyDeviation, noisy: !!c.noisy } };
  const lvl = (old: number, mid: number): "low" | "medium" | "high" => (age >= old ? "high" : age >= mid ? "medium" : "low");
  const topFloor = t.floor != null && t.totalFloors != null && t.floor >= t.totalFloors;
  const risk: InspectionPlan["risk"] = age >= 40 || a.renovatedRecently ? "high" : age >= 20 ? "medium" : "low";
  const systems: InspectionPlan["systems"] = [
    { name: "איטום ורטיבות", focus: "כתמים, עובש, צבע מתקלף, איטום מרפסות וגג, רטיבות סביב חלונות. מד לחות מאשר במספרים.", risk: topFloor ? "high" : lvl(30, 15) },
    { name: "צנרת ואינסטלציה", focus: "לחץ מים, דליפות בקירות ומתחת לריצוף, ניקוז איטי, סיפונים, דוד וחיבורים בחדרים הרטובים.", risk: lvl(35, 20) },
    { name: "חשמל", focus: "לוח חשמל, מפסק פחת, הארקה, שקעים, סימני עומס וחיווט ישן.", risk: lvl(35, 25) },
    { name: "שלד וקונסטרוקציה", focus: "סדקים בקירות, בתקרות, במרפסות ובחזית; שקיעות ברצפה.", risk: b.flags.preSeismicCode ? "high" : lvl(45, 25) },
    { name: "ריצוף וחיפוי", focus: "אריחים חלולים, שקועים או סדוקים (בדיקת הקשה), חיפוי מתנתק, שיפועים במקלחת.", risk: lvl(30, 15) },
    { name: "חלונות, דלתות ונגרות", focus: "אטימות חלונות, תריסים, סגירה ונעילה, משקופים וארונות.", risk: lvl(30, 15) },
  ];
  if (topFloor || age >= 35) systems.push({ name: "גג ורכוש משותף", focus: "איטום הגג המשותף, מרזבים, חדר מדרגות וחזית — תיקון כאן מתחלק בין כל הדיירים.", risk: "high" });

  const hidden = [
    a.renovatedRecently && "הדירה שופצה לאחרונה — צבע טרי וגמר חדש עלולים להסתיר רטיבות וסדקים ישנים. בקשו קבלות ופירוט עבודות.",
    age >= 35 && "צנרת מתכת מקורית בבניין ישן נוטה לדלוף בתוך הקירות ומתחת לריצוף.",
    b.flags.balconyDeviation && "המרפסת נסגרה — בדקו איטום, חיבור לשלד וסדקים במפגש בין הישן לחדש.",
    b.flags.noisy && "רעש מהכביש — בדקו את סוג החלונות ואטימותם בחדרי השינה.",
    "ריהוט צמוד לקיר ושטיחים יכולים להסתיר בדיוק את מה שחשוב לראות — בקשו להזיז.",
  ].filter((x): x is string => !!x);

  const budget: InspectionPlan["repairBudget"] = [];
  if (age >= 35) budget.push({ item: "החלפת צנרת מים בדירה", low: 25_000, high: 60_000, likelihood: age >= 45 ? "גבוהה" : "בינונית" });
  if (age >= 30) budget.push({ item: "לוח חשמל, הארקה ומפסק פחת", low: 4_000, high: 9_000, likelihood: "בינונית" });
  if (topFloor || age >= 30) budget.push({ item: "איטום גג / מרפסת (חלקכם)", low: 6_000, high: 25_000, likelihood: topFloor ? "גבוהה" : "בינונית" });
  budget.push({ item: "תיקוני רטיבות נקודתיים", low: 3_000, high: 12_000, likelihood: age >= 20 ? "בינונית" : "נמוכה" });
  if (age >= 25) budget.push({ item: "החלפת חלונות אלומיניום", low: 15_000, high: 40_000, likelihood: "נמוכה" });

  return {
    risk,
    why: risk === "high" ? `בניין בן ${age} שנים${a.renovatedRecently ? " ודירה ששופצה לאחרונה" : ""} — כאן בדק בית הוא לא המלצה, הוא חובה.` : risk === "medium" ? `בניין בן ${age} שנים — שחיקה טבעית בצנרת, באיטום ובחשמל.` : "בניין צעיר יחסית — הבדיקה תתמקד בגמרים, ברטיבות ובשינויים שעשה המוכר.",
    cost: inspectionCost(t.areaSqm ?? 90),
    addOns: [
      { label: "תרמוגרפיה (מצלמה תרמית לאיתור רטיבות נסתרת)", cost: "350–600 ₪", recommended: risk !== "low" },
      { label: "בדיקת לחץ מים", cost: "250–400 ₪", recommended: age >= 30 },
      { label: "צילום צנרת ביוב", cost: "לפי הצעת מחיר", recommended: age >= 40 },
      { label: "מהנדס קונסטרוקציה", cost: "1,000–2,000 ₪", recommended: b.flags.preSeismicCode },
    ],
    systems,
    hiddenRisks: hidden,
    repairBudget: budget,
  };
}

export function officialDocuments(f: Partial<DemoBundle["flags"]>): OfficialDoc[] {
  const docs: OfficialDoc[] = [
    { name: "נסח טאבו (רישום מקרקעין)", issuer: "רשם המקרקעין", priority: "חובה", cost: "כ-20 ₪, מקוון",
      why: "בעלות, משכנתאות, הערות אזהרה ועיקולים. מזמינים שוב ביום החתימה.", how: "באתר gov.il לפי גוש, חלקה ותת-חלקה.", url: "https://www.gov.il/he/service/land_registration_extract" },
    { name: "נסח בית משותף + תשריט", issuer: "רשם המקרקעין", priority: "חובה", cost: "אגרה סמלית",
      why: "מאמת את מיקום הדירה, ההצמדות (חניה, מחסן, גג) והרכוש המשותף.", how: "יחד עם הנסח, או בלשכת רישום המקרקעין." },
    { name: "היתר בנייה + גרמושקה (תיק בניין)", issuer: "הרשות המקומית · ארכיון הנדסה", priority: f.balconyDeviation ? "רלוונטי לנכס הזה" : "מומלץ", cost: "חינם עד מאות ₪",
      why: "הדרך היחידה לדעת אם כל שטח הדירה חוקי — השמאי והבנק מסתמכים עליו.", how: "באתר העירייה (תיק בניין מקוון) או בארכיון ההנדסה." },
    { name: "טופס 4 / תעודת גמר", issuer: "הרשות המקומית", priority: "מומלץ", cost: "חינם", why: "מאשר שהבניין אוכלס כדין.", how: "בתיק הבניין." },
    { name: "בדיקה ברשם המשכונות", issuer: "רשם המשכונות", priority: f.notInTabu ? "רלוונטי לנכס הזה" : "מומלץ", cost: "תשלום סמלי, מקוון",
      why: "שעבודים שלא מופיעים בטאבו — קריטי בדירה שרשומה בחברה משכנת.", how: "באתר רשם המשכונות לפי שם ות\"ז המוכר.", url: "https://www.gov.il/he/departments/units/pledges_registrar" },
    { name: "בדיקה במרשמי מס שבח ומס רכוש", issuer: "רשות המסים", priority: "מומלץ", cost: "חינם",
      why: "פרטי הנכס כפי שהם רשומים במיסוי מקרקעין — מסייע לאמת עסקאות קודמות ופרטי זיהוי.", how: "שירות מקוון ב-gov.il; דורש הזדהות ממשלתית ברמה 3.", url: "https://www.gov.il/he/service/testing-real-estate-assets" },
  ];
  if (f.lease || f.notInTabu) docs.push({ name: f.lease ? "אישור זכויות + חוזה חכירה (רמ\"י)" : "אישור זכויות מהחברה המשכנת", issuer: f.lease ? "רשות מקרקעי ישראל" : "החברה המשכנת", priority: "רלוונטי לנכס הזה", cost: f.lease ? "חינם, מקוון" : "דמי טיפול",
    why: "כשהדירה לא רשומה כבעלות בטאבו — זה המסמך שמוכיח מה אתם קונים.", how: f.lease ? "באתר רמ\"י או דרך המוכר." : "דרך המוכר מול החברה המשכנת." });
  if (f.renewal) docs.push({ name: "מידע תכנוני + שומת היטל השבחה", issuer: "הוועדה המקומית לתכנון ובנייה", priority: "רלוונטי לנכס הזה", cost: "חינם עד מאות ₪",
    why: "סטטוס תוכנית ההתחדשות וחשיפה להיטל השבחה.", how: "בקשת מידע תכנוני מהוועדה המקומית." });
  docs.push({ name: "אישורי היעדר חובות: עירייה וועד בית", issuer: "המוכר", priority: "חובה", cost: "חינם", why: "נדרש לרישום הדירה על שמכם; ועד הבית יגלה גבייה מיוחדת מתוכננת.", how: "המוכר מזמין לקראת החתימה." });
  return docs;
}
