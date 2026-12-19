// ───────── מודל הנתונים של תדריך מודיעין ─────────

export type LayerId =
  | "price"        // L-01 מחיר ושווי
  | "planning"     // L-02 תכנון ובנייה
  | "legal"        // L-03 משפטי ורישום
  | "environment"  // L-04 סביבה ובריאות
  | "security"     // L-05 ביטחון ומיגון
  | "neighborhood" // L-06 חיים בשכונה
  | "investment";  // L-07 השקעה ועתיד

/** ok = נבדק ותקין (בלי השפעה על הציון), positive = יתרון */
export type Severity = "ok" | "positive" | "info" | "watch" | "warning" | "critical";

/** מאפייני דירה שהקונה מזין (F07). undefined = לא ידוע — שונה מ"אין" (false). */
export type PropertyType = "apartment" | "garden" | "penthouse" | "duplex" | "cottage" | "studio";
export type Renovation = "new" | "renovated" | "fair" | "needs";
export type AreaSource = "listing" | "arnona" | "permit" | "tabu";
export interface PropertyExtra {
  propertyType?: PropertyType;
  renovation?: Renovation;
  balcony?: boolean;
  storage?: boolean;
  mamad?: boolean;
  airDirections?: number;
  areaSource?: AreaSource;
}
export const EXTRA_KEYS = ["propertyType", "renovation", "balcony", "storage", "mamad", "airDirections", "areaSource"] as const;
export const pickExtra = (o: PropertyExtra): PropertyExtra =>
  Object.fromEntries(EXTRA_KEYS.filter((k) => o[k] !== undefined).map((k) => [k, o[k]])) as PropertyExtra;
export const PROPERTY_TYPE_LABEL: Record<PropertyType, string> = { apartment: "דירה", garden: "דירת גן", penthouse: "פנטהאוז / גג", duplex: "דופלקס", cottage: "קוטג' / צמוד קרקע", studio: "סטודיו" };
export const RENOVATION_LABEL: Record<Renovation, string> = { new: "חדשה מקבלן", renovated: "משופצת", fair: "מצב סביר", needs: "דורשת שיפוץ" };
export const AREA_SOURCE_LABEL: Record<AreaSource, string> = { listing: "לפי המודעה", arnona: "לפי הארנונה", permit: "לפי היתר", tabu: "לפי טאבו" };

/** מטרת הרכישה — משנה מס רכישה, מימון מקסימלי ואת סדרי העדיפויות בתדריך */
export type Purpose = "residence" | "upgrade" | "investment";

/** כל ממצא חייב מקור — זה עיקרון יסוד של המוצר */
export interface SourceRef {
  id: string;           // מזהה פנימי של המקור, למשל "tax-authority-deals"
  name: string;         // "רשות המסים · עסקאות נדל\"ן"
  url?: string;         // קישור למקור הציבורי
  retrievedAt: string;  // ISO — מתי נאסף
  dataDate?: string;    // תאריך עדכון הנתון במקור
}

export interface Finding {
  code: string;         // "ENV-02"
  layer: LayerId;
  title: string;
  detail: string;
  severity: Severity;
  source: SourceRef;
  /** מה זה אומר עבורכם ומה לעשות עם זה */
  action?: string;
  /** השפעה כספית משוערת (₪) — חיובי = עלות/סיכון, שלילי = חיסכון/ערך */
  costImpact?: { low: number; high: number; label: string };
  /** שאלה למוכר שנגזרת מהממצא (אם רלוונטי) */
  sellerQuestion?: string;
  /** מיקום על המפה (WGS84) אם יש */
  geo?: { lat: number; lng: number; radiusM?: number; polygon?: [number, number][] };
}

export interface Comparable {
  address: string;
  date: string;         // YYYY-MM
  rooms: number;
  areaSqm: number;
  floor?: number;
  price: number;
  /** מחיר למ"ר אחרי נרמול לקומה ולתאריך */
  adjPpsqm?: number;
  distanceM?: number;
  source: SourceRef;
}

export interface PlanItem {
  id: string;           // מספר תוכנית
  name: string;
  status: "בהפקדה" | "מאושרת" | "בתכנון" | "תת\"ל מאושרת" | string;
  distanceM: number;
  impact: "positive" | "negative" | "mixed";
  kind: "urban-renewal" | "tower" | "transit" | "road" | "public" | "other";
  /** הסבר בשפה של קונה: מה זה אומר על הבית */
  meaning?: string;
  /** צפי מימוש */
  eta?: string;
  polygon?: [number, number][];
  source: SourceRef;
}

export interface Target extends PropertyExtra {
  input: string;
  normalizedAddress: string;
  city: string;
  neighborhood?: string;
  lat: number;
  lng: number;
  gush?: string;
  helka?: string;
  askingPrice?: number;
  areaSqm?: number;
  rooms?: number;
  floor?: number;
  totalFloors?: number;
  apartment?: string;
  entrance?: string;
  buildYear?: number;
  elevator?: boolean;
  parking?: boolean;
  purpose: Purpose;
  equity?: number;
  monthlyIncome?: number;
}

export interface LayerResult {
  id: LayerId;
  code: string;         // "L-01"
  title: string;
  score: number;        // 0..100
  /** איכות הנתונים שעליהם נשען הציון */
  confidence: "high" | "medium" | "low" | "none";
  bottomLine: string;
  findings: Finding[];
}

export interface MarketData {
  cityPpsqm?: number;
  /** מחיר למ"ר בבניין עצמו (אם הייתה עסקה בבניין) ובאותו רחוב */
  buildingPpsqm?: number;
  streetPpsqm?: number;
  areaMedianPpsqm: number;
  fairPrice: number;
  fairRange: { low: number; high: number };
  askingGapPct?: number;
  trend?: { year: number; ppsqm: number }[];
  yoyPct?: number;
  fiveYearPct?: number;
  rentMonthly?: number;
  grossYieldPct?: number;
  daysOnMarket?: number;
  liquidity?: "high" | "medium" | "low";
  /** כמה עסקאות שימשו לחישוב */
  compsCount?: number;
  source: SourceRef;
}

export interface MonthlyCosts {
  arnona: number;
  vaad: number;
  insurance: number;
  maintenanceReserve: number;
}

/** ציון סביבה 0–10 מול הממוצע הארצי (כמו דוח שכונתי) */
export interface AreaScore { key: string; label: string; icon: string; score: number; national?: number; highlights: string[]; source?: string }

/** תוכנית בדק בית מותאמת לנכס */
export interface InspectionPlan {
  risk: "low" | "medium" | "high";
  why: string;
  cost: { low: number; high: number };
  addOns: { label: string; cost: string; recommended: boolean }[];
  systems: { name: string; focus: string; risk: "low" | "medium" | "high" }[];
  hiddenRisks: string[];
  repairBudget: { item: string; low: number; high: number; likelihood: "גבוהה" | "בינונית" | "נמוכה" }[];
}

/** מסמך רשמי שכדאי להשיג — מאיפה, כמה עולה ולמה */
export interface OfficialDoc { name: string; issuer: string; why: string; how: string; cost: string; url?: string; priority: "חובה" | "מומלץ" | "רלוונטי לנכס הזה" }

export interface Report {
  id: string;
  createdAt: string;
  tier: "summary" | "full";
  target: Target;
  overallScore: number;
  verdict: string;
  verdictTone: "go" | "go-negotiate" | "caution" | "stop";
  executiveSummary: string;
  negotiation?: { low: number; high: number; opening: number; walkAway: number };
  negotiationArguments: string[];
  pros: string[];
  cons: string[];
  /** מה צריך לקרות כדי שההמלצה תשתנה */
  verdictChangers: string[];
  layers: LayerResult[];
  comparables: Comparable[];
  plans: PlanItem[];
  market?: MarketData;
  monthly?: MonthlyCosts;
  redFlags: Finding[];
  /** כמה ממצאים: בעיות / לתשומת לב / תקין */
  status: { issues: number; attention: number; ok: number };
  areaScores?: AreaScore[];
  inspection?: InspectionPlan;
  documents: OfficialDoc[];
  sellerQuestions: string[];
  sources: SourceRef[];
  demo: boolean;
  /** שכבות/מקורות שלא נבדקו אוטומטית בתדריך הזה (שקיפות מלאה) */
  notChecked?: string[];
  /** דיוק איתור הכתובת */
  /** נקודות עניין עם מיקום (מפת הסביבה) */
  pois?: { kind: string; name: string; lat: number; lng: number; d: number }[];
  geoPrecision?: "address" | "street" | "area";
  /** נתונים ממקורות ציבוריים נוספים — לגרפים */
  extras?: Extras;
  /** יומן הסריקה: אילו מקורות ענו, כמה זמן ומה מצאו */
  scanLog?: ScanEvent[];
  /** תדריך לדוגמה — פתוח לכולם */
  sample?: boolean;
}

/** אירוע סריקה — מקור אחד שענה (או לא) */
export interface ScanEvent { id: string; label: string; ok: boolean; ms: number; summary: string; at?: { lat: number; lng: number }; points?: { lat: number; lng: number }[] }

export interface Extras {
  priceIndex?: { region: string; series: { period: string; idx: number }[]; national: { period: string; idx: number }[]; yoy: number; fiveY?: number; nationalYoy: number; latest: string };
  crime?: { city: string; year: number; total: number; byYear: { year: number; n: number }[]; groups: { label: string; n: number }[];
    area?: { names: string[]; n: number; perArea: number; cityMedianPerArea: number; rankPct: number }; areas: number };
  soil?: { sites: { address: string; type: string; status: string; d: number; lat: number; lng: number }[] };
  air?: { pm25: number; pm10: number; no2: number; o3: number; days: number };
  elevationM?: number;
  landUse?: { radius: number; slices: { label: string; group: string; pct: number }[]; atHome?: string; coverage: number; cells: { lat: number; lng: number; group: string }[] };
  pipes?: { gasM?: number; fuelM?: number };
}
