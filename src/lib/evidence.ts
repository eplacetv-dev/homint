// F16 — מאיפה בא כל נתון: מקור רשמי, מידע פתוח, הערכת מודל, חישוב שלנו או דיווח משתמש.
import type { SourceRef } from "./types";

export type EvidenceKind = "official" | "open" | "model" | "calc" | "user";
export const EVIDENCE: Record<EvidenceKind, { label: string; hint: string }> = {
  official: { label: "מקור רשמי", hint: "נתון שפורסם על ידי גוף ממשלתי או ציבורי" },
  open: { label: "מידע פתוח", hint: "מיפוי קהילתי (OpenStreetMap) — עלול להיות חסר או לא מעודכן" },
  model: { label: "הערכת מודל", hint: "תוצר של מודל חיצוני (איכות אוויר, גובה) ולא מדידה בנקודה" },
  calc: { label: "חישוב הומינט", hint: "מסקנה או חישוב שלנו לפי נתונים אחרים — ראו את ההסבר בממצא" },
  user: { label: "דיווח משתמש", hint: "פרטים שהוזנו ידנית ולא אומתו מול מקור" },
};

export function evidenceKind(s: SourceRef): EvidenceKind {
  const id = s.id;
  if (id === "user-input" || id === "nadlan-user") return "user";
  if (id === "homint-model" || id.startsWith("homint")) return "calc";
  if (id.startsWith("osm")) return "open";
  if (id.startsWith("open-meteo")) return "model";
  return "official";
}
