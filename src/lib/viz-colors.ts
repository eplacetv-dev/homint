// צבעים קטגוריאליים לגרפים — בסדר קבוע, לפי ישות. מודול משותף לשרת וללקוח.
export const CAT = ["#257de0", "#f47230", "#00a888", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2"];
export const OTHER = "#9aa7b5";
export const LU_COLOR: Record<string, string> = {
  "מגורים": CAT[0], "מסחר ותעסוקה": CAT[1], "מבני ציבור": CAT[2], "דרכים ותחבורה": CAT[3], "שטחים פתוחים": CAT[5], "אחר": OTHER,
};
