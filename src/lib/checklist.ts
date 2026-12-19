// צ'קליסט בדיקות לפני חתימה וציר זמן לעסקה — מותאמים לממצאי התדריך.
import { nis } from "./finance";
import { AREA_SOURCE_LABEL, type Report } from "./types";

export interface CheckItem { id: string; phase: "before-offer" | "before-signing" | "at-signing"; title: string; who: string; cost: string; why: string; priority: boolean }

export const PHASES: Record<CheckItem["phase"], string> = {
  "before-offer": "לפני שמגישים הצעה",
  "before-signing": "לפני חתימה על ההסכם",
  "at-signing": "בחתימה ומיד אחריה",
};

export function checklist(r: Report): CheckItem[] {
  const has = (code: string) => r.layers.some((l) => l.findings.some((f) => f.code === code));
  const old = (r.target.buildYear ?? 2000) < 1985;
  const items: CheckItem[] = [
    { id: "pre-approval", phase: "before-offer", title: "אישור עקרוני למשכנתא", who: "אתם · בנק / יועץ", cost: "ללא עלות", why: "יודעים בדיוק כמה אפשר לשלם, ומחזקים את ההצעה מול המוכר.", priority: true },
    { id: "visit", phase: "before-offer", title: "ביקור שני בשעות עומס (08:00 / 18:00)", who: "אתם", cost: "ללא עלות", why: has("ENV-02") ? "התדריך זיהה רעש תחבורה — תשמעו בעצמכם." : "רעש, חניה ותאורה נראים אחרת בשעות שונות.", priority: has("ENV-02") },
    { id: "school", phase: "before-offer", title: "בירור אזור רישום לבית ספר", who: "מחלקת חינוך בעירייה", cost: "ללא עלות", why: "בית הספר הקרוב אינו בהכרח בית הספר שלכם.", priority: false },
    { id: "inspection", phase: "before-signing", title: old ? "בדק בית הנדסי + מהנדס קונסטרוקציה" : "בדק בית הנדסי", who: "מהנדס / הנדסאי בניין רשום", cost: r.inspection ? `${r.inspection.cost.low.toLocaleString("he-IL")}–${r.inspection.cost.high.toLocaleString("he-IL")} ₪` : "1,500–4,500 ₪", why: "אחרי הסכמה עקרונית על המחיר ולפני החתימה. ודאו שהבודק רשום ושהדוח כולל תמונות, תקנים ואומדן עלות לכל ליקוי.", priority: (r.inspection?.risk ?? "low") !== "low" },
    { id: "pledges", phase: "before-signing", title: "בדיקה ברשם המשכונות", who: "עורך הדין", cost: "תשלום סמלי", why: "שעבודים שלא מופיעים בנסח הטאבו — במיוחד כשהדירה לא רשומה בטאבו.", priority: has("LEG-08") || has("LEG-02") },
    { id: "tax-registry", phase: "before-signing", title: "בדיקה במרשמי מס שבח ומס רכוש", who: "אתם / עורך הדין · gov.il", cost: "חינם", why: "מאמתת את פרטי הנכס במיסוי מקרקעין. דורש הזדהות ממשלתית ברמה 3.", priority: false },
    { id: "tabu", phase: "before-signing", title: "נסח טאבו עדכני + נסח בית משותף ותשריט", who: "עורך הדין", cost: "כ-20 ₪", why: "בעלות, משכנתאות, עיקולים, הערות אזהרה והצמדות. להזמין שוב ביום החתימה.", priority: has("LEG-06") || has("LEG-07") },
    { id: "building-file", phase: "before-signing", title: "תיק בניין והיתרים בעירייה", who: "אתם / עורך הדין", cost: "ללא עלות – מאות ₪", why: has("LEG-03") ? "התדריך זיהה חריגת בנייה אפשרית — חובה לבדוק." : "מוודא שכל שטח הדירה חוקי ומוכר לבנק.", priority: has("LEG-03") },
    { id: "appraiser", phase: "before-signing", title: "שמאי מקרקעין", who: "שמאי (דרך הבנק)", cost: "2,000–3,500 ₪", why: "הבנק מממן לפי השמאות, לא לפי המחיר שסיכמתם.", priority: (r.market?.askingGapPct ?? 0) > 0.04 },
    { id: "levy", phase: "before-signing", title: "בירור היטל השבחה בוועדה המקומית", who: "עורך הדין", cost: "ללא עלות", why: has("PLN-07") ? "יש תוכנית מופקדת/מאושרת — מי משלם חייב להיות כתוב בהסכם." : "בודק שאין חוב פתוח שיעבור אליכם.", priority: has("PLN-07") },
    { id: "vaad", phase: "before-signing", title: "אישור ועד בית: אין חובות וגבייה מיוחדת", who: "המוכר / ועד הבית", cost: "ללא עלות", why: "שיפוץ גג או חזית מתוכנן יכול לעלות עשרות אלפי שקלים.", priority: old },
    { id: "arnona", phase: "before-signing", title: "אישור עירייה על היעדר חובות", who: "המוכר", cost: "ללא עלות", why: "נדרש לרישום הדירה על שמכם.", priority: false },
  ];
  const t = r.target;
  // F38: פער או אי-ודאות בשטח פותחים בירור של בסיס המדידה
  if (t.areaSqm && t.areaSource !== "tabu" && t.areaSource !== "permit")
    items.push({ id: "area-basis", phase: "before-offer", title: "בירור בסיס המדידה של השטח", who: "המוכר · עורך הדין · שמאי", cost: "ללא עלות", why: `השטח שהוזן (${t.areaSqm} מ"ר) ${t.areaSource ? AREA_SOURCE_LABEL[t.areaSource] : "ממקור לא ידוע"}. שטח במודעה, בארנונה, בהיתר ובטאבו נמדדים אחרת (ברוטו / נטו / כולל קירות). מחיר למ"ר תקף רק על אותו בסיס.`, priority: t.areaSource === "listing" || !t.areaSource });
  if (t.renovation === "needs" || t.renovation === "fair")
    items.push({ id: "reno-quote", phase: "before-offer", title: "הצעת מחיר לשיפוץ לפני ההצעה", who: "קבלן שיפוצים / מהנדס", cost: "ללא עלות – כמה מאות ₪", why: "מצב הדירה שסימנתם מחייב תקציב שיפוץ. בלי הצעת מחיר אי אפשר לדעת מה המחיר האמיתי.", priority: t.renovation === "needs" });
  if (t.mamad === false)
    items.push({ id: "mamad", phase: "before-offer", title: "תוכנית מיגון: מקלט בניין או ציבורי, ואפשרות לתוספת ממ\"ד", who: "ועד הבית · מהנדס · עיריה", cost: "ללא עלות לבירור", why: "סימנתם שאין ממ\"ד. בררו לאן יורדים באזעקה ואם יש בבניין תוכנית תמ\"א או הרחבה שמוסיפה ממ\"ד.", priority: true });
  if (has("LEG-02")) items.push({ id: "rights", phase: "before-signing", title: "אישור זכויות מהחברה המשכנת", who: "עורך הדין", cost: "1,500–5,000 ₪ דמי העברה", why: "הדירה עוד לא בטאבו — הזכויות רשומות בחברה.", priority: true });
  if (has("LEG-05")) items.push({ id: "inheritance", phase: "before-signing", title: "צו ירושה / קיום צוואה רשום", who: "עורך הדין", cost: "ללא עלות לכם", why: "בלי זה המוכרים לא יכולים להעביר בעלות.", priority: true });
  if (has("PLN-01")) items.push({ id: "developer", phase: "before-signing", title: "הסכם היזם וסטטוס חתימות הדיירים", who: "עורך הדין", cost: "ללא עלות", why: "ההסכם יחייב גם אתכם כבעלים החדשים.", priority: true });
  items.push(
    { id: "warning-note", phase: "at-signing", title: "רישום הערת אזהרה לטובתכם", who: "עורך הדין", cost: "כ-180 ₪ אגרה", why: "מגן עליכם מפני מכירה כפולה או עיקול. מיד אחרי החתימה.", priority: true },
    { id: "tax-report", phase: "at-signing", title: "דיווח לרשות המסים ותשלום מס רכישה", who: "עורך הדין", cost: "לפי המחשבון", why: "דיווח תוך 30 יום ותשלום תוך 60 יום מהחתימה — אחרת ריבית וקנסות.", priority: false },
    { id: "insurance", phase: "at-signing", title: "ביטוח מבנה ותכולה מיום המסירה", who: "אתם", cost: "כ-1,500–3,000 ₪ לשנה", why: "הבנק ידרוש ביטוח מבנה ממילא; ודאו כיסוי לנזקי מים.", priority: false },
    { id: "handover", phase: "at-signing", title: "פרוטוקול מסירה וקריאת מונים", who: "אתם + המוכר", cost: "ללא עלות", why: "מים, חשמל, גז וארנונה — מעבירים לשמכם מיום המסירה.", priority: false },
  );
  return items;
}

export function nextSteps(r: Report): { title: string; detail: string }[] {
  const n = r.negotiation;
  return [
    { title: "מסדרים מימון", detail: "אישור עקרוני משני בנקים לפחות. בלי זה כל הצעה היא ניחוש." },
    { title: "בודקים לפני שמציעים", detail: "ביקור שני, בדק בית, ושאלות למוכר מהרשימה בתדריך — בכתב, בוואטסאפ." },
    { title: "מגישים הצעה", detail: n ? `פתיחה ב-${nis(n.opening)}, עם הטיעונים מהתדריך. יעד: ${nis(n.low)}–${nis(n.high)}. נקודת עצירה: ${nis(n.walkAway)}.` : "הצעה בעל פה, \"בכפוף לבדיקות ולהסכם\". לא חותמים על זיכרון דברים." },
    { title: "עורך הדין בודק", detail: "נסח טאבו, תיק בניין, היטל השבחה, חובות. השמאי של הבנק מעריך את הדירה." },
    { title: "מנהלים משא ומתן על ההסכם", detail: "לוח תשלומים, מועד מסירה, היטל השבחה, מה נשאר בדירה, ופיצוי מוסכם." },
    { title: "חותמים ומגנים על עצמכם", detail: "הערת אזהרה מיד, דיווח לרשות המסים תוך 30 יום, ותשלומים רק לחשבון נאמנות או מול מסמכים." },
    { title: "מקבלים מפתח", detail: "פרוטוקול מסירה, קריאת מונים, העברת ארנונה וביטוח — ומתחילים לגור." },
  ];
}
