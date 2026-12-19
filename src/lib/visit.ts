// F53 — רשימת ביקור מותאמת לנכס: מה לבדוק בעיניים, באוזניים ובשאלות, לפי מה שהתדריך יודע.
import { planStage } from "./plan-stage";
import type { Report } from "./types";

export interface VisitItem { id: string; group: string; title: string; how: string; why?: string }
export const VISIT_GROUPS = ["בתוך הדירה", "הבניין", "הסביבה", "שאלות"] as const;

export function visitChecklist(r: Report): VisitItem[] {
  const t = r.target, pois = r.pois ?? [];
  const near = (kinds: string[], m: number) => pois.some((p) => kinds.includes(p.kind) && p.d <= m);
  const top = t.propertyType === "penthouse" || (t.floor != null && t.totalFloors != null && t.floor >= t.totalFloors);
  const ground = t.propertyType === "garden" || t.propertyType === "cottage" || t.floor === 0;
  const age = t.buildYear ? new Date().getFullYear() - t.buildYear : undefined;
  const has = (code: string) => r.layers.some((l) => l.findings.some((f) => f.code === code));
  const items: VisitItem[] = [
    { id: "light", group: "בתוך הדירה", title: "אור טבעי ואוורור", how: "בקרו ביום. פתחו חלונות בכל חדר ובדקו זרימת אוויר בין חזיתות.", why: t.airDirections === 1 ? "סימנתם כיוון אוויר אחד — זה עיקר הבדיקה." : undefined },
    { id: "damp", group: "בתוך הדירה", title: "סימני רטיבות ועובש", how: "תקרות, פינות, תחתית קירות חיצוניים, ארונות קיר וחדרי רחצה. ריח טחב הוא סימן.", why: ground ? "קומת קרקע או גן — רטיבות מהקרקע שכיחה." : undefined },
    { id: "water", group: "בתוך הדירה", title: "לחץ מים וניקוז", how: "פתחו ברז ומקלחת יחד, הורידו מים באסלה. בדקו שהמים לא עומדים בניקוז." },
    { id: "electric", group: "בתוך הדירה", title: "לוח חשמל ושקעים", how: "לוח עם מפסק פחת, מספר מעגלים, שקעים מחוברים בפועל.", why: age && age > 35 ? `הבניין בן ${age} — חיווט ישן עלול לדרוש החלפה.` : undefined },
    { id: "windows", group: "בתוך הדירה", title: "חלונות, תריסים ואטימה", how: "פתחו וסגרו כל חלון ותריס. חפשו סדקים, אטמים שחוקים וכתמי מים בשוליים." },
    { id: "reception", group: "בתוך הדירה", title: "קליטה סלולרית ואינטרנט", how: "בדקו קליטה בכל חדר ושאלו אילו ספקי סיבים זמינים בבניין." },
    { id: "noise", group: "הסביבה", title: "רעש עם חלון פתוח וסגור", how: "עמדו דקה בכל חדר שינה, פעם עם חלון פתוח ופעם סגור.", why: near(["bus", "brt", "lrt", "rail"], 80) ? "יש תחנת תחבורה ציבורית ממש ליד — סביר שתשמעו תנועה." : undefined },
    { id: "parking", group: "הסביבה", title: "חניה בערב", how: "חזרו אחרי 19:00 ובדקו כמה זמן לוקח למצוא חניה.", why: t.parking === false ? "סימנתם שאין חניה צמודה." : undefined },
    { id: "lobby", group: "הבניין", title: "לובי, מדרגות וחזית", how: "ניקיון, תאורה, סדקים בחזית, מצב תיבות הדואר והמעלית — מראים איך הבניין מתוחזק." },
  ];
  if (top) items.push({ id: "roof", group: "הבניין", title: "גג ואיטום", how: "בקשו לעלות לגג. שאלו מתי בוצע איטום אחרון, ובדקו כתמים בתקרת הדירה.", why: "קומה עליונה — נזילות מהגג הן הסיכון העיקרי." });
  if (ground) items.push({ id: "privacy", group: "הסביבה", title: "פרטיות וניקוז בגשם", how: "בדקו מה רואים מהרחוב והשכנים, ולאן זורמים מי גשם בחצר.", why: "קומת קרקע או גן." });
  if (t.elevator === false && (t.floor ?? 0) >= 3) items.push({ id: "stairs", group: "הבניין", title: "עלייה ברגל עם קניות", how: "עלו את המדרגות עם תיק. שאלו אם יש תוכנית להוספת מעלית ומה העלות לדייר.", why: `קומה ${t.floor} בלי מעלית.` });
  if (t.mamad !== true && (t.mamad === false || (t.buildYear ?? 2000) < 1993)) items.push({ id: "shelter", group: "הבניין", title: "לאן יורדים באזעקה", how: "מצאו את המקלט או המרחב המוגן הקרוב ומדדו כמה זמן לוקח להגיע אליו מהדירה.", why: t.mamad === false ? "סימנתם שאין ממ\"ד." : "לפי שנת הבנייה כנראה אין ממ\"ד." });
  if (age && age > 40) items.push({ id: "pipes", group: "הבניין", title: "צנרת ותשתיות משותפות", how: "שאלו מתי הוחלפו צנרת המים והביוב, ואם יש תוכנית תמ\"א 38 או פינוי-בינוי.", why: `בניין בן ${age}.` });
  if (t.renovation === "needs") items.push({ id: "contractor", group: "בתוך הדירה", title: "קבלן או מהנדס בביקור", how: "הביאו איש מקצוע להערכת היקף ועלות השיפוץ לפני ההצעה.", why: "סימנתם שהדירה דורשת שיפוץ." });
  if (has("ENV-01")) items.push({ id: "antenna", group: "הסביבה", title: "האנטנה הסלולרית", how: "אתרו אותה מהמרפסת ומהגג, ושאלו את הוועד אם יש הסכם עם חברת סלולר.", why: "התדריך מצא אנטנה קרובה." });
  if (r.plans.some((p) => planStage(p) === "approved" && p.distanceM <= 250)) items.push({ id: "site", group: "הסביבה", title: "אתר הבנייה המאושר", how: "עברו ליד המגרש של התוכנית המאושרת הקרובה (בפרק התכנון) ובדקו מה כבר בשטח.", why: "יש תוכנית מאושרת עד 250 מ'." });
  items.push(
    { id: "vaad-q", group: "שאלות", title: "לוועד הבית", how: "דמי ועד, חובות פתוחים, שיפוץ מתוכנן (גג, חזית, מעלית) וגבייה מיוחדת." },
    { id: "neighbors-q", group: "שאלות", title: "לשכנים (אם הם מסכימים לדבר)", how: "רעש, שכנים, חניה, ליקויים חוזרים בבניין ואיך מתנהל הוועד." },
    { id: "seller-q", group: "שאלות", title: "למוכר", how: "למה מוכרים, ממתי הדירה על השוק, מה נשאר בדירה, ומתי אפשר למסור." },
  );
  return items;
}
