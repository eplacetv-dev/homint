// שלב התוכנית בשפה של קונה. משותף לשרת וללקוח.
export type PlanStage = "approved" | "deposit" | "planning" | "national";
export const STAGE: Record<PlanStage, { label: string; long: string; color: string; order: number }> = {
  planning: { label: "בתכנון", long: "בשלבי תכנון ודיונים — שנים עד מימוש", color: "#6a4ce2", order: 0 },
  deposit: { label: "בהפקדה", long: "פורסמה להתנגדויות — עכשיו הזמן להגיש התנגדות", color: "#f47230", order: 1 },
  approved: { label: "מאושרת", long: "מאושרת — מותר לבנות לפיה; ייתכן שטרם נבנתה", color: "#257de0", order: 2 },
  national: { label: "תשתית לאומית", long: "תוכנית תשתית ארצית (תת\"ל): מטרו, רכבת, כבישים", color: "#00a888", order: 3 },
};
export function planStage(p: { status: string; kind?: string; id?: string }): PlanStage {
  if (/תת"?ל/.test(p.status) || /^תתל|^תת"ל/.test(p.id ?? "")) return "national";
  if (/אישור|מאושרת|בתוקף|תוקף/.test(p.status)) return "approved";
  if (/הפקדה|התנגדו/.test(p.status)) return "deposit";
  return "planning";
}
