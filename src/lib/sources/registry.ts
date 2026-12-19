// רשימת המקורות הגלויים שהתדריך נשען עליהם.
// כל ממצא בתדריך מצביע לאחד מהם — כך הלקוח תמיד רואה מאיפה הגיע המידע.
//
// status:
//   live    — מחובר בקוד (adapter פעיל)
//   import  — דורש ייבוא תקופתי של קובץ/שכבה למסד (ETL)
//   manual  — דורש הסכם/רכישה (למשל נסח טאבו דרך ספק מורשה)

export interface SourceDef {
  id: string;
  name: string;
  owner: string;
  url: string;
  layers: string[];
  status: "live" | "import" | "manual";
  notes: string;
}

export const SOURCES: SourceDef[] = [
  {
    id: "tax-authority-deals",
    name: "עסקאות נדל\"ן",
    owner: "רשות המסים",
    url: "https://www.nadlan.gov.il",
    layers: ["price"],
    status: "import",
    notes: "אין API רשמי פתוח. לבדוק תנאי שימוש לפני איסוף אוטומטי; עדיף ייבוא מסודר או הסכם.",
  },
  {
    id: "iplan-xplan",
    name: "תוכניות בניין עיר (XPlan)",
    owner: "מינהל התכנון",
    url: "https://mavat.iplan.gov.il",
    layers: ["planning", "investment"],
    status: "live",
    notes: "שאילתה מרחבית לשכבת התוכניות לפי מעטפת סביב הנכס. לאמת את כתובת השירות מול מינהל התכנון.",
  },
  {
    id: "mapi-ortho",
    name: "אורתופוטו (תצ\"א)",
    owner: "המרכז למיפוי ישראל",
    url: "https://www.govmap.gov.il",
    layers: ["aerial"],
    status: "live",
    notes: "שכבת רקע לתצ\"א דרך GovMap API (דורש טוקן). לבדוק תנאי רישוי להצגה בדו\"ח בתשלום.",
  },
  {
    id: "govmap-parcels",
    name: "גושים וחלקות",
    owner: "GovMap / מפ\"י",
    url: "https://www.govmap.gov.il",
    layers: ["legal", "planning"],
    status: "live",
    notes: "המרת כתובת לגוש/חלקה.",
  },
  {
    id: "osm-nominatim",
    name: "גיאוקודינג (OpenStreetMap)",
    owner: "OpenStreetMap",
    url: "https://nominatim.openstreetmap.org",
    layers: ["geo"],
    status: "live",
    notes: "גיבוי לגיאוקודינג. מגבלת קצב: בקשה לשנייה; בפרודקשן להחליף לשירות מסחרי או עצמאי.",
  },
  {
    id: "moep-noise",
    name: "מפות רעש וקרינה",
    owner: "המשרד להגנת הסביבה",
    url: "https://www.gov.il/he/departments/ministry_of_environmental_protection",
    layers: ["environment"],
    status: "import",
    notes: "שכבות GIS של רעש תחבורה ומתקני שידור.",
  },
  {
    id: "hfc-shelters",
    name: "מקלטים וזמני התגוננות",
    owner: "פיקוד העורף / רשויות מקומיות",
    url: "https://www.oref.org.il",
    layers: ["security"],
    status: "import",
    notes: "זמני התגוננות לפי אזור; מקלטים ציבוריים מקבצי data.gov.il של הרשויות.",
  },
  {
    id: "cbs-socio",
    name: "מדד חברתי-כלכלי",
    owner: "הלמ\"ס",
    url: "https://www.cbs.gov.il",
    layers: ["neighborhood"],
    status: "import",
    notes: "אשכול לפי אזור סטטיסטי.",
  },
  {
    id: "mot-gtfs",
    name: "תחבורה ציבורית (GTFS)",
    owner: "משרד התחבורה",
    url: "https://www.gov.il/he/departments/ministry_of_transport_and_road_safety",
    layers: ["neighborhood", "investment"],
    status: "import",
    notes: "תחנות וקווים קיימים; תת\"לים לתחבורה עתידית.",
  },
  {
    id: "moe-schools",
    name: "מוסדות חינוך",
    owner: "משרד החינוך",
    url: "https://data.gov.il",
    layers: ["neighborhood"],
    status: "import",
    notes: "מיקומי בתי ספר וגנים.",
  },
  {
    id: "land-registry",
    name: "נסח טאבו",
    owner: "רשם המקרקעין",
    url: "https://www.gov.il/he/service/land_registration_extract",
    layers: ["legal"],
    status: "manual",
    notes: "בתשלום לכל נסח. בשלב א' צ'קליסט; בשלב ב' רכישה אוטומטית דרך ספק מורשה.",
  },
  {
    id: "homint-model",
    name: "מודל הומינט",
    owner: "הומינט",
    url: "",
    layers: ["investment", "price"],
    status: "live",
    notes: "חישובים פנימיים (נרמול מחירים, ציון השבחה) — תמיד מציינים על אילו מקורות הם נשענים.",
  },
];

export const sourceById = (id: string) => SOURCES.find((s) => s.id === id);
