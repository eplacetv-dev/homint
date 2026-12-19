// קטלוג המקורות הציבוריים שהסריקה פונה אליהם. בטוח לשימוש גם בצד הלקוח.
export interface SourceInfo { id: string; label: string; org: string; what: string; url: string; group: "place" | "planning" | "environment" | "life" | "security" | "market" }

export const SCAN_SOURCES: SourceInfo[] = [
  { id: "geo", label: "איתור הכתובת", org: "GovMap · OpenStreetMap", what: "קואורדינטות, עיר ושכונה", url: "https://www.govmap.gov.il", group: "place" },
  { id: "xplan", label: "תוכניות בנייה", org: "מינהל התכנון · XPlan", what: "תוכניות מפורטות ב-500 מ' — סטטוס, יח\"ד, קו כחול", url: "https://mavat.iplan.gov.il", group: "planning" },
  { id: "ttl", label: "תשתיות לאומיות", org: "מינהל התכנון · תת\"ל", what: "מטרו, רכבת קלה, כבישים ארציים ב-1.5 ק\"מ", url: "https://mavat.iplan.gov.il", group: "planning" },
  { id: "shimour", label: "שימור מבנים", org: "מינהל התכנון", what: "האם הבניין מסומן לשימור", url: "https://www.iplan.gov.il", group: "planning" },
  { id: "landuse", label: "ייעודי קרקע", org: "מינהל התכנון · xplan", what: "מה מותר לבנות סביב הבית: מגורים, ציבור, דרכים", url: "https://www.iplan.gov.il", group: "planning" },
  { id: "pipes", label: "קווי גז ודלק", org: "מינהל התכנון · תמ\"א 37", what: "מרחק מתוואי הולכת גז טבעי ודלק", url: "https://www.iplan.gov.il", group: "environment" },
  { id: "transit", label: "תחבורה ציבורית", org: "משרד התחבורה", what: "תחנות אוטובוס, רכבת ורכבת קלה", url: "https://data.gov.il/dataset/bus_stops", group: "life" },
  { id: "edu", label: "מוסדות חינוך", org: "משרד החינוך", what: "בתי ספר, גנים ומעונות במרחק הליכה", url: "https://data.gov.il/dataset/mosdot_edu", group: "life" },
  { id: "osm", label: "שירותים בשכונה", org: "OpenStreetMap", what: "פארקים, מרפאות, סופרמרקטים, מקלטים", url: "https://www.openstreetmap.org", group: "life" },
  { id: "antennas", label: "אנטנות סלולריות", org: "המשרד להגנת הסביבה", what: "מתקני שידור ומדידות קרינה", url: "https://data.gov.il/dataset/antennaactive", group: "environment" },
  { id: "fuel", label: "תחנות דלק", org: "משרד האנרגיה", what: "תחנות דלק סמוכות", url: "https://data.gov.il/dataset/gas-station", group: "environment" },
  { id: "soil", label: "זיהום קרקע", org: "המשרד להגנת הסביבה", what: "אתרים חשודים כמזוהמים ב-500 מ'", url: "https://data.gov.il/dataset/contaminatedterrains", group: "environment" },
  { id: "air", label: "איכות אוויר", org: "Open-Meteo · CAMS", what: "ממוצע 30 יום של חלקיקים, NO₂ ואוזון", url: "https://open-meteo.com", group: "environment" },
  { id: "elevation", label: "גובה פני הקרקע", org: "Open-Meteo · Copernicus DEM", what: "גובה מעל פני הים", url: "https://open-meteo.com", group: "environment" },
  { id: "alert", label: "זמן התגוננות", org: "פיקוד העורף", what: "אזור התרעה ושניות למרחב מוגן", url: "https://www.oref.org.il", group: "security" },
  { id: "crime", label: "פשיעה", org: "משטרת ישראל", what: "תיקים לפי סוג ואזור סטטיסטי, 2021–2025", url: "https://data.gov.il/dataset/crime_records_data", group: "security" },
  { id: "cbs", label: "מדד מחירי הדירות", org: "הלמ\"ס", what: "מגמת המחירים במחוז ובארץ", url: "https://www.cbs.gov.il", group: "market" },
];
export const sourceLabel = (id: string) => SCAN_SOURCES.find((s) => s.id === id)?.label ?? id;
