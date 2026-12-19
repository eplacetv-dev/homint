// נתוני דמו — לשימוש ב-DEMO_MODE בלבד. מסומנים בתדריך כ"המחשה".
// הגנרטור דטרמיניסטי: אותה כתובת תמיד מפיקה אותו תדריך, וכתובות שונות מפיקות תדריכים שונים
// ועקביים פנימית (גיל בניין → מיגון, סייסמי, התחדשות; עיר → מחיר, זמן התגוננות, תחבורה).
import type { Comparable, Finding, PlanItem, Purpose, SourceRef, Target } from "./types";

const t = () => new Date().toISOString();
const S = (id: string, name: string, dataDate?: string, url?: string): SourceRef => ({ id, name, dataDate, url, retrievedAt: t() });

export const SRC = {
  deals: () => S("tax-authority-deals", "רשות המסים · עסקאות נדל\"ן", "2026-11", "https://www.nadlan.gov.il"),
  xplan: (d = "2026-11") => S("iplan-xplan", "מינהל התכנון · מבא\"ת", d, "https://mavat.iplan.gov.il"),
  permits: () => S("rishui-zamin", "רישוי זמין · בקשות להיתר", "2026-10", "https://www.gov.il/he/departments/rishui_zamin"),
  tabu: () => S("land-registry", "רשם המקרקעין · נסח (צ'קליסט)", undefined, "https://www.gov.il/he/service/land_registration_extract"),
  noise: () => S("moep-noise", "המשרד להגנת הסביבה · מפת רעש", "2025", "https://www.gov.il/he/departments/ministry_of_environmental_protection"),
  antennas: () => S("moep-radiation", "המשרד להגנת הסביבה · מתקני שידור", "2026-09"),
  seismic: () => S("gsi-seismic", "המכון הגיאולוגי · תקן 413", "2025"),
  hfc: () => S("hfc-shelters", "פיקוד העורף · אזורי התגוננות", "2026", "https://www.oref.org.il"),
  shelters: () => S("muni-shelters", "הרשות המקומית · מקלטים ציבוריים", "2026"),
  cbs: () => S("cbs-socio", "הלמ\"ס · מדד חברתי-כלכלי", "2021", "https://www.cbs.gov.il"),
  gtfs: () => S("mot-gtfs", "משרד התחבורה · GTFS", "2026-11"),
  schools: () => S("moe-schools", "משרד החינוך · מוסדות חינוך", "2026"),
  model: () => S("homint-model", "מודל הומינט (נרמול עסקאות)"),
  rent: () => S("cbs-rent", "הלמ\"ס · סקר שכר דירה", "2026-Q3"),
  arnona: () => S("muni-arnona", "צו הארנונה העירוני", "2026"),
  pledges: () => S("pledges-registry", "רשם המשכונות", "2026-11", "https://www.gov.il/he/departments/units/pledges_registrar"),
  enforcement: () => S("enforcement", "רשות האכיפה והגבייה · עיקולים", "2026-11"),
  rmi: () => S("rmi", "רשות מקרקעי ישראל", "2026", "https://land.gov.il"),
  buildingFile: () => S("muni-building-file", "תיק בניין · ארכיון הנדסה עירוני", "2026"),
  dangerous: () => S("muni-dangerous", "הרשות המקומית · מבנים מסוכנים ושימור", "2026"),
  soil: () => S("moep-soil", "המשרד להגנת הסביבה · קרקעות מזוהמות", "2025"),
  power: () => S("iec-lines", "חברת החשמל · קווי מתח עליון (GovMap)", "2026"),
  emissions: () => S("moep-emissions", "המשרד להגנת הסביבה · היתרי פליטה", "2025"),
  fuel: () => S("osm-poi", "OpenStreetMap · נקודות עניין", "2026-11", "https://www.openstreetmap.org"),
  meitzav: () => S("moe-meitzav", "משרד החינוך · שקיפות (מיצ\"ב)", "2025"),
  health: () => S("moh-clinics", "משרד הבריאות · מרפאות ובתי מרקחת", "2026"),
  police: () => S("police-crime", "משטרת ישראל · נתוני פשיעה (data.gov.il)", "2025"),
};

// ───────── עזרי אקראיות דטרמיניסטית ─────────
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function rng(seed: string) {
  let a = hash(seed);
  const next = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo: number, hi: number) => lo + next() * (hi - lo),
    int: (lo: number, hi: number) => Math.floor(lo + next() * (hi - lo + 1)),
    chance: (p: number) => next() < p,
    pick: <T,>(arr: readonly T[]) => arr[Math.floor(next() * arr.length)],
  };
}
type Rng = ReturnType<typeof rng>;

// ───────── ערים ─────────
export interface City {
  name: string; aliases: string[]; lat: number; lng: number;
  ppsqm: number;       // מחיר ממוצע למ"ר (המחשה, 2026)
  yieldPct: number;    // תשואה ברוטו אופיינית
  arnona: number;      // ארנונה חודשית למ"ר (ממוצע)
  responseSec: number; // זמן התגוננות
  rail: boolean;       // רכבת קלה / מטרו מתוכננים
  socio: number;       // אשכול אופייני
  hoods: string[];
}

export const CITIES: City[] = [
  { name: "תל אביב-יפו", aliases: ["תל אביב", "תל-אביב", "ת\"א", "יפו"], lat: 32.0853, lng: 34.7818, ppsqm: 61000, yieldPct: 2.6, arnona: 9.5, responseSec: 90, rail: true, socio: 8, hoods: ["הצפון הישן", "לב העיר", "פלורנטין", "נווה צדק", "רמת אביב", "יד אליהו", "בבלי", "הדר יוסף"] },
  { name: "רמת גן", aliases: ["רמת-גן", "ר\"ג"], lat: 32.0823, lng: 34.8106, ppsqm: 38500, yieldPct: 2.9, arnona: 8.2, responseSec: 90, rail: true, socio: 8, hoods: ["מרכז העיר", "הבורסה", "תל בנימין", "רמת חן", "הגפן", "נחלת גנים"] },
  { name: "גבעתיים", aliases: [], lat: 32.0722, lng: 34.8102, ppsqm: 42500, yieldPct: 2.8, arnona: 8.0, responseSec: 90, rail: true, socio: 8, hoods: ["בורוכוב", "שינקין", "ארלוזורוב", "גבעת רמב\"ם"] },
  { name: "ירושלים", aliases: ["י-ם", "ירושליים"], lat: 31.7683, lng: 35.2137, ppsqm: 37000, yieldPct: 2.9, arnona: 7.4, responseSec: 90, rail: true, socio: 6, hoods: ["רחביה", "בית הכרם", "קטמון", "ארנונה", "רמות", "גילה", "קריית יובל"] },
  { name: "חיפה", aliases: [], lat: 32.794, lng: 34.9896, ppsqm: 18500, yieldPct: 3.6, arnona: 7.1, responseSec: 60, rail: false, socio: 7, hoods: ["כרמל מרכזי", "נווה שאנן", "אחוזה", "בת גלים", "רמת אלמוגי", "הדר"] },
  { name: "הרצליה", aliases: [], lat: 32.1624, lng: 34.8443, ppsqm: 44000, yieldPct: 2.6, arnona: 8.6, responseSec: 90, rail: true, socio: 8, hoods: ["הרצליה הצעירה", "נווה עמל", "גליל ים", "מרכז העיר"] },
  { name: "רעננה", aliases: [], lat: 32.1848, lng: 34.8713, ppsqm: 36000, yieldPct: 2.8, arnona: 7.8, responseSec: 90, rail: false, socio: 8, hoods: ["מרכז", "נווה זמר", "לב הפארק", "שכונה צפונית"] },
  { name: "כפר סבא", aliases: [], lat: 32.1782, lng: 34.9076, ppsqm: 31500, yieldPct: 3.0, arnona: 7.5, responseSec: 90, rail: false, socio: 8, hoods: ["הירוקה", "הדרים", "מרכז העיר", "כפר סבא הצעירה"] },
  { name: "הוד השרון", aliases: [], lat: 32.1593, lng: 34.8932, ppsqm: 33000, yieldPct: 2.8, arnona: 7.2, responseSec: 90, rail: false, socio: 8, hoods: ["גיל עמל", "נווה נאמן", "מגדיאל"] },
  { name: "פתח תקווה", aliases: ["פתח תקוה", "פ\"ת"], lat: 32.0871, lng: 34.8875, ppsqm: 29500, yieldPct: 3.1, arnona: 7.3, responseSec: 90, rail: true, socio: 7, hoods: ["כפר גנים", "אם המושבות", "מרכז העיר", "הדר גנים", "נווה גן"] },
  { name: "ראשון לציון", aliases: ["ראשל\"צ", "ראשון"], lat: 31.973, lng: 34.7925, ppsqm: 29000, yieldPct: 3.1, arnona: 7.0, responseSec: 90, rail: true, socio: 7, hoods: ["נחלת יהודה", "רמז", "נווה הדרים", "מערב העיר"] },
  { name: "חולון", aliases: [], lat: 32.0158, lng: 34.7874, ppsqm: 30000, yieldPct: 3.2, arnona: 7.4, responseSec: 90, rail: true, socio: 6, hoods: ["קריית שרת", "ג'סי כהן", "תל גיבורים", "נאות רחל"] },
  { name: "בת ים", aliases: [], lat: 32.0171, lng: 34.7454, ppsqm: 30500, yieldPct: 3.2, arnona: 7.2, responseSec: 90, rail: true, socio: 5, hoods: ["רמת הנשיא", "רמת יוסף", "מרכז העיר", "קו הים"] },
  { name: "נתניה", aliases: [], lat: 32.3215, lng: 34.8532, ppsqm: 27500, yieldPct: 3.2, arnona: 6.8, responseSec: 90, rail: false, socio: 6, hoods: ["עיר ימים", "פולג", "רמת פולג", "מרכז העיר", "קריית השרון"] },
  { name: "רחובות", aliases: [], lat: 31.8928, lng: 34.8113, ppsqm: 25500, yieldPct: 3.2, arnona: 6.7, responseSec: 90, rail: false, socio: 7, hoods: ["רחובות החדשה", "מרכז העיר", "נווה יהודה"] },
  { name: "מודיעין-מכבים-רעות", aliases: ["מודיעין"], lat: 31.8989, lng: 35.0104, ppsqm: 28000, yieldPct: 3.0, arnona: 6.9, responseSec: 90, rail: false, socio: 8, hoods: ["מוריה", "אבני חן", "הנביאים", "בוכמן"] },
  { name: "אשדוד", aliases: [], lat: 31.8044, lng: 34.6553, ppsqm: 22000, yieldPct: 3.4, arnona: 6.4, responseSec: 45, rail: false, socio: 5, hoods: ["רובע י\"א", "רובע ט\"ו", "רובע ג'", "סיטי"] },
  { name: "אשקלון", aliases: [], lat: 31.6688, lng: 34.5743, ppsqm: 16500, yieldPct: 3.7, arnona: 6.0, responseSec: 30, rail: false, socio: 5, hoods: ["ברנע", "אפרידר", "נווה הדקלים", "מרינה"] },
  { name: "באר שבע", aliases: ["ב\"ש"], lat: 31.2518, lng: 34.7913, ppsqm: 14500, yieldPct: 4.0, arnona: 5.8, responseSec: 60, rail: false, socio: 5, hoods: ["רמות", "נווה זאב", "שכונה ה'", "נאות לון"] },
  { name: "חדרה", aliases: [], lat: 32.434, lng: 34.9196, ppsqm: 19500, yieldPct: 3.5, arnona: 6.2, responseSec: 90, rail: false, socio: 6, hoods: ["בית אליעזר", "גבעת אולגה", "מרכז העיר"] },
  { name: "בני ברק", aliases: [], lat: 32.0807, lng: 34.8338, ppsqm: 33500, yieldPct: 3.1, arnona: 6.6, responseSec: 90, rail: true, socio: 2, hoods: ["מרכז", "פרדס כץ", "רמת אלחנן"] },
  { name: "קריית אונו", aliases: ["קרית אונו"], lat: 32.0634, lng: 34.8553, ppsqm: 37000, yieldPct: 2.8, arnona: 7.6, responseSec: 90, rail: false, socio: 8, hoods: ["מרכז", "קריית אונו הצעירה", "נווה אפרים"] },
  { name: "ראש העין", aliases: [], lat: 32.0956, lng: 34.9567, ppsqm: 27000, yieldPct: 3.1, arnona: 6.8, responseSec: 90, rail: false, socio: 7, hoods: ["פסגת אפק", "נווה אפק", "מרכז"] },
  { name: "נס ציונה", aliases: [], lat: 31.9293, lng: 34.7987, ppsqm: 30000, yieldPct: 3.0, arnona: 6.9, responseSec: 90, rail: false, socio: 8, hoods: ["נס ציונה החדשה", "מרכז", "גני איילון"] },
];

const STREETS = ["הרצל", "ז'בוטינסקי", "ביאליק", "ויצמן", "סוקולוב", "אחד העם", "רוטשילד", "בן גוריון", "הנביאים", "קק\"ל", "ארלוזורוב", "הגפן", "העצמאות", "יהודה הלוי"];

export function parseAddress(input: string): { street: string; city: City; matched: boolean } {
  const clean = input.replace(/\s+/g, " ").trim();
  for (const c of CITIES) {
    for (const n of [c.name, ...c.aliases]) {
      const i = clean.indexOf(n);
      if (i >= 0) {
        const street = (clean.slice(0, i) + clean.slice(i + n.length)).replace(/^[\s,،-]+|[\s,،-]+$/g, "").trim();
        return { street: street || clean, city: c, matched: true };
      }
    }
  }
  return { street: clean, city: CITIES[1], matched: false };
}

/** הזזה במטרים מנקודה (קירוב שטוח, מספיק לרדיוס של ק"מ) */
export const offset = (lat: number, lng: number, dx: number, dy: number): [number, number] => [
  lat + dy / 111320,
  lng + dx / (111320 * Math.cos((lat * Math.PI) / 180)),
];
const box = (t: Pick<Target, "lat" | "lng">, x1: number, y1: number, x2: number, y2: number): [number, number][] => [
  offset(t.lat, t.lng, x1, y1), offset(t.lat, t.lng, x2, y1), offset(t.lat, t.lng, x2, y2), offset(t.lat, t.lng, x1, y2),
];

const round = (n: number, step: number) => Math.round(n / step) * step;

// ───────── הגנרטור ─────────
export interface DemoInput {
  address: string; askingPrice?: number; areaSqm?: number; rooms?: number; floor?: number;
  buildYear?: number; purpose?: Purpose; equity?: number; monthlyIncome?: number; parking?: boolean; elevator?: boolean;
}

export interface DemoBundle {
  target: Target;
  city: City;
  areaPpsqm: number;
  trend: { year: number; ppsqm: number }[];
  comps: Comparable[];
  plans: PlanItem[];
  findings: Finding[];
  daysOnMarket: number;
  area: { busStops: number; busLines: number; peakFreq: number; trainM: number; kindergartens: number; clinics: number; pharmacies: number; meitzavDelta: number; crimeDelta: number; walkScore: number; sheltersNear: number; nightDb: number; schools: number; parkM: number; renovatedRecently: boolean; factories: number; socio: number };
  flags: { renewal: boolean; mamad: boolean; preSeismicCode: boolean; tower: boolean; road: boolean; transit: boolean; lease: boolean; notInTabu: boolean; balconyDeviation: boolean; noisy: boolean; inheritance: boolean };
}

export function demoBundle(input: DemoInput): DemoBundle {
  const { street, city } = parseAddress(input.address);
  const r = rng(`${street}|${city.name}`);

  // ── המטרה ──
  const [dx, dy] = [r.range(-900, 900), r.range(-900, 900)];
  const [lat, lng] = offset(city.lat, city.lng, dx, dy);
  const neighborhood = r.pick(city.hoods);
  const rooms = input.rooms ?? r.pick([3, 3.5, 4, 4, 4.5, 5]);
  const areaSqm = input.areaSqm ?? Math.round(rooms * 23 + r.range(-6, 10));
  const buildYear = input.buildYear ?? r.pick([1958, 1964, 1969, 1972, 1976, 1983, 1990, 1996, 2004, 2012, 2019]);
  const totalFloors = buildYear < 1985 ? r.int(3, 4) : buildYear < 2005 ? r.int(4, 9) : r.int(7, 18);
  const floor = Math.min(input.floor ?? r.int(1, Math.max(1, totalFloors - 1)), totalFloors);
  const elevator = input.elevator ?? (buildYear >= 1990 || r.chance(0.15));
  const parking = input.parking ?? (buildYear >= 1985 ? r.chance(0.85) : r.chance(0.25));

  const hoodFactor = r.range(0.9, 1.12);
  const ageFactor = buildYear >= 2010 ? 1.08 : buildYear >= 1995 ? 1.0 : 0.94;
  const areaPpsqm = round(city.ppsqm * hoodFactor * ageFactor, 100);
  const floorFactor = 1 + Math.min(floor, 8) * 0.012 - (!elevator && floor >= 3 ? 0.05 : 0);
  const fairGuess = areaPpsqm * floorFactor * areaSqm * (parking ? 1.02 : 0.98);
  const askingPrice = input.askingPrice ?? round(fairGuess * r.range(1.0, 1.1), 10_000);

  const target: Target = {
    input: input.address,
    normalizedAddress: street,
    city: city.name,
    neighborhood,
    lat, lng,
    gush: String(r.int(6100, 7300)),
    helka: String(r.int(12, 640)),
    askingPrice, areaSqm, rooms, floor, totalFloors, buildYear, elevator, parking,
    purpose: input.purpose ?? "residence",
    equity: input.equity,
    monthlyIncome: input.monthlyIncome,
  };

  // ── מגמת מחירים (שש שנים) ──
  const growth = [0, 0.11, 0.14, -0.025, 0.055, 0.04, 0.018].map((g) => g + r.range(-0.015, 0.015));
  const trend: { year: number; ppsqm: number }[] = [];
  let p = areaPpsqm;
  for (let y = 2026, i = growth.length - 1; y >= 2020; y--, i--) {
    trend.unshift({ year: y, ppsqm: round(p, 100) });
    p = p / (1 + growth[i]);
  }

  // ── עסקאות השוואה ──
  const streetName = street.replace(/\d+.*$/, "").trim() || r.pick(STREETS);
  const comps: Comparable[] = [];
  const n = r.int(6, 8);
  for (let i = 0; i < n; i++) {
    const sameBuilding = i === 0 && r.chance(0.6);
    const monthsAgo = r.int(1, 20);
    const d = new Date(2026, 11 - monthsAgo, 1);
    const cRooms = Math.max(2, rooms + r.pick([-1, -0.5, 0, 0, 0, 0.5, 1]));
    const cArea = Math.round(cRooms * 23 + r.range(-8, 10));
    const cFloor = r.int(0, Math.max(1, totalFloors));
    const timeFactor = 1 - (monthsAgo / 12) * 0.035;
    const ppsqm = areaPpsqm * timeFactor * (1 + Math.min(cFloor, 8) * 0.012) * r.range(0.9, 1.08);
    const price = round(ppsqm * cArea, 5_000);
    const adj = (price / cArea) * (1 + (monthsAgo / 12) * 0.035) * ((1 + Math.min(floor, 8) * 0.012) / (1 + Math.min(cFloor, 8) * 0.012));
    comps.push({
      address: sameBuilding ? `${street} (אותו בניין)` : `${r.chance(0.5) ? streetName : r.pick(STREETS)} ${r.int(2, 60)}`,
      date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      rooms: cRooms, areaSqm: cArea, floor: cFloor, price,
      adjPpsqm: Math.round(adj),
      distanceM: sameBuilding ? 0 : r.int(60, 650),
      source: SRC.deals(),
    });
  }
  comps.sort((a, b) => (a.date < b.date ? 1 : -1));

  // ── דגלים מבניים ──
  const renewal = buildYear < 1985 && r.chance(0.7);
  const mamad = buildYear >= 1993 || (renewal ? false : r.chance(0.2));
  const preSeismicCode = buildYear < 1980;
  const tower = r.chance(0.5);
  const road = r.chance(0.35);
  const transit = city.rail && r.chance(0.8);
  const noisy = r.chance(road ? 0.8 : 0.35);
  const antenna = r.chance(0.3);
  const balconyDeviation = r.chance(buildYear < 2000 ? 0.4 : 0.15);
  const notInTabu = buildYear >= 2008 && r.chance(0.35);
  const inheritance = r.chance(0.12);
  const thirdPartyNote = r.chance(0.07);
  const constructionNext = r.chance(0.35);
  const shelterM = mamad ? r.int(120, 400) : r.int(60, 380);
  const schools = r.int(1, 4);
  const parkM = r.int(80, 700);
  const walkToRail = transit ? r.int(5, 16) : 0;
  const daysOnMarket = Math.round(r.range(35, 140) * (city.ppsqm > 35000 ? 0.8 : 1.1));

  // ── תוכניות ──
  const plans: PlanItem[] = [];
  if (renewal) plans.push({
    id: `${r.int(500, 599)}-${r.int(1000000, 1099999)}`, name: r.chance(0.5) ? "פינוי-בינוי · מתחם התחדשות" : "תוכנית רובע · התחדשות עירונית",
    status: r.pick(["בהפקדה", "בתכנון", "מאושרת"]), distanceM: 0, impact: "positive", kind: "urban-renewal",
    meaning: "הבניין בתוך המתחם. אם התוכנית תמומש — דירה חדשה וגדולה יותר (בדרך כלל +12–25 מ\"ר, ממ\"ד, חניה ומעלית) תמורת הדירה הקיימת, אבל גם שנים של אי-ודאות ומגורים בשכירות בזמן הבנייה.",
    eta: "5–10 שנים", polygon: box(target, -80, -60, 100, 80), source: SRC.xplan(),
  });
  if (tower) plans.push({
    id: `${r.int(500, 599)}-${r.int(1100000, 1199999)}`, name: `מגדל מגורים ${r.int(18, 32)} קומות`,
    status: r.pick(["מאושרת", "בהפקדה"]), distanceM: r.int(150, 320), impact: "mixed", kind: "tower",
    meaning: "תוספת צפיפות, תנועה ושנתיים-שלוש של עבודות. מצד שני — מסחר בקומת הקרקע ושדרוג סביבתי. בדקו הצללה על החזית.",
    eta: "2–4 שנים", polygon: box(target, 140, 120, 200, 180), source: SRC.xplan("2026-06"),
  });
  if (transit) plans.push({
    id: r.pick(["תת\"ל 101 · M1", "תת\"ל 102 · M2", "תת\"ל 71 · הקו הסגול"]), name: r.pick(["מטרו · תחנה", "רכבת קלה · תחנה"]),
    status: "תת\"ל מאושרת", distanceM: r.int(300, 800), impact: "positive", kind: "transit",
    meaning: "תחנת הסעת המונים במרחק הליכה מעלה ביקושים לאורך זמן. בשנות העבודות צפויים חסימות ורעש.",
    eta: "2030–2035", polygon: box(target, -380, -380, -300, -300), source: SRC.gtfs(),
  });
  if (road) plans.push({
    id: `${r.int(500, 599)}-${r.int(1200000, 1299999)}`, name: "הרחבת דרך ל-4 נתיבים",
    status: "בתכנון", distanceM: r.int(25, 90), impact: "negative", kind: "road",
    meaning: "יותר תנועה ורעש מול הבית, ואולי הפקעה של רצועה מהגינה המשותפת.",
    eta: "3–6 שנים", polygon: [offset(lat, lng, -450, 110), offset(lat, lng, 450, 110)], source: SRC.xplan(),
  });
  if (r.chance(0.55)) plans.push({
    id: `${r.int(500, 599)}-${r.int(1300000, 1399999)}`, name: r.pick(["בית ספר יסודי חדש", "פארק שכונתי", "מרכז קהילתי ומעונות יום"]),
    status: r.pick(["מאושרת", "בתכנון"]), distanceM: r.int(200, 600), impact: "positive", kind: "public",
    meaning: "שטח ציבורי שמשפר את איכות החיים למשפחות ושומר על ערך הנכס.",
    eta: "2–5 שנים", polygon: box(target, -260, 200, -170, 290), source: SRC.xplan(),
  });

  // ── נתונים נוספים (משפטי, סביבה, שירותים) ──
  const lease = r.chance(0.18);
  const leaseCapitalized = lease && r.chance(0.6);
  const lien = r.chance(0.05);
  const pledge = notInTabu && r.chance(0.4);
  const parkingNotInPermit = parking && r.chance(0.18);
  const storage = r.chance(0.4);
  const unusedRights = r.chance(buildYear < 1990 ? 0.45 : 0.15);
  const unusedSqm = r.int(12, 40);
  const dangerousBuilding = buildYear < 1975 && r.chance(0.06);
  const conservation = buildYear < 1950 || (buildYear < 1965 && r.chance(0.05));
  const contaminated = r.chance(0.05);
  const powerLine = r.chance(0.1);
  const factories = r.chance(0.2) ? r.int(1, 3) : 0;
  const fuelStation = r.chance(0.12);
  const gasPipe = r.chance(0.05);
  const renovatedRecently = r.chance(0.3);
  const busStops = r.int(4, 22), busLines = r.int(6, 40), peakFreq = r.pick([4, 6, 8, 10, 12, 15]);
  const trainM = city.rail ? r.int(400, 2200) : r.int(1500, 6000);
  const kindergartens = r.int(4, 30), clinics = r.int(2, 18), pharmacies = r.int(1, 9);
  const meitzavDelta = r.int(-12, 14);
  const crimeDelta = r.int(-35, 30); // % מול הממוצע הארצי
  const walkScore = r.int(45, 95);
  const sheltersNear = mamad ? r.int(1, 8) : r.int(0, 6);
  const nightDb = noisy ? r.int(56, 66) : r.int(42, 52);

  // ── ממצאים ──
  const F: Finding[] = [];
  const add = (f: Finding) => F.push(f);
  const age = 2026 - buildYear;

  // L-02 תכנון
  if (renewal) {
    add({ code: "PLN-01", layer: "planning", severity: "positive", title: "הבניין במתחם התחדשות עירונית",
      detail: `הבניין (${age} שנים) כלול בתוכנית התחדשות. זה פוטנציאל השבחה משמעותי — אבל לא ודאי ולא מיידי.`,
      action: "בקשו מהמוכר את הסכם היזם (אם נחתם), אחוז החתימות בבניין, ואת זהות היזם. בדקו את היזם בפנקס הקבלנים.",
      costImpact: { low: -250_000, high: -600_000, label: "שווי השבחה פוטנציאלי (לא ודאי)" },
      source: SRC.xplan(), sellerQuestion: "האם נחתם הסכם עם יזם? כמה מהדיירים חתמו, ומה התמורה המוצעת לכל דירה?" });
    add({ code: "PLN-07", layer: "planning", severity: "warning", title: "חשיפה להיטל השבחה",
      detail: "אם התוכנית תאושר לפני רישום הדירה על שמכם — היטל ההשבחה (50% מעליית השווי) עלול ליפול עליכם במימוש.",
      action: "עורך הדין חייב להכניס להסכם סעיף מפורש: היטל השבחה בגין תוכניות שאושרו או הופקדו לפני יום החתימה — על המוכר.",
      costImpact: { low: 30_000, high: 180_000, label: "חשיפה אפשרית" },
      source: SRC.xplan(), sellerQuestion: "האם אתם מוכנים שהיטל השבחה בגין תוכניות קיימות יחול עליכם, בכתב בהסכם?" });
  } else if (preSeismicCode) {
    add({ code: "PLN-02", layer: "planning", severity: "info", title: "בניין ותיק ללא תוכנית התחדשות פעילה",
      detail: "לא נמצאה תוכנית התחדשות מאושרת או מופקדת לבניין. מסלול תמ\"א 38 הסתיים; כיום חיזוק ותוספת זכויות עוברים דרך מסלולים חלופיים ותוכניות עירוניות.",
      action: "בדקו במחלקת ההתחדשות העירונית בעירייה אם המתחם מסומן לתכנון עתידי.", source: SRC.xplan() });
  }
  if (tower) add({ code: "PLN-04", layer: "planning", severity: "watch", title: `מגדל מתוכנן במרחק ${plans.find((x) => x.kind === "tower")!.distanceM} מ'`,
    detail: "עשוי להצל על החזית בשעות אחה\"צ בחורף ולהוסיף עומס תנועה. שנות בנייה = רעש ואבק.",
    action: "בקשו מהוועדה המקומית את נספח ההצללה של התוכנית.", source: SRC.xplan("2026-06") });
  if (constructionNext) add({ code: "PLN-05", layer: "planning", severity: "watch", title: "בקשה להיתר בנייה במגרש הסמוך",
    detail: "הוגשה בקשה להריסה ובנייה מחדש בבניין צמוד. צפויות 24–36 חודשי עבודה.",
    action: "אם אתם עובדים מהבית או עם תינוק — שקלו את זה ברצינות. אפשר להגיש התנגדות בתוך 15 יום מהפרסום.",
    source: SRC.permits(), sellerQuestion: "האם ידוע לכם על עבודות בנייה צפויות בבניינים הסמוכים?" });

  // L-03 משפטי
  if (notInTabu) add({ code: "LEG-02", layer: "legal", severity: "watch", title: "הדירה רשומה בחברה משכנת, לא בטאבו",
    detail: "בניין חדש יחסית שטרם עבר רישום כבית משותף. זה נפוץ, אבל מאריך ומייקר את ההעברה ודורש אישור זכויות.",
    action: "בקשו אישור זכויות עדכני מהחברה המשכנת ובדקו מתי צפוי רישום הבית המשותף.",
    costImpact: { low: 1_500, high: 5_000, label: "דמי העברה לחברה המשכנת" },
    source: SRC.tabu(), sellerQuestion: "מתי צפוי רישום הבית המשותף בטאבו?" });
  else if (lease) add({ code: "LEG-01", layer: "legal", severity: leaseCapitalized ? "info" : "watch", title: leaseCapitalized ? "חכירה מהוונת מרמ\"י — לא בעלות מלאה" : "חכירה לא מהוונת מרמ\"י",
    detail: leaseCapitalized ? `גוש ${target.gush} חלקה ${target.helka}. הקרקע בחכירה מרשות מקרקעי ישראל, מהוונת עד ${r.int(2055, 2075)}. בפועל קרוב מאוד לבעלות.` : "דמי החכירה לא שולמו מראש. במכירה או בתוספת בנייה ייתכנו דמי הסכמה או דמי היתר לרמ\"י.",
    action: leaseCapitalized ? "בקשו את חוזה החכירה ואישור זכויות מרמ\"י. ודאו שתקופת החכירה מכסה לפחות 50 שנה קדימה — הבנקים בודקים את זה." : "בקשו מהמוכר להוון את החכירה לפני המכירה או לקזז את העלות מהמחיר.",
    costImpact: leaseCapitalized ? undefined : { low: 15_000, high: 90_000, label: "היוון חכירה / דמי היתר" },
    source: SRC.rmi(), sellerQuestion: "האם החכירה מהוונת? אפשר לקבל אישור זכויות עדכני מרמ\"י?" });
  else add({ code: "LEG-01", layer: "legal", severity: "ok", title: "בעלות פרטית רשומה בטאבו",
    detail: `גוש ${target.gush} חלקה ${target.helka}. בעלות מלאה (לא חכירה) בבית משותף רשום.`,
    action: "הזמינו נסח טאבו עדכני ביום החתימה, ולא רק בתחילת המשא ומתן.", source: SRC.tabu() });
  add({ code: "LEG-04", layer: "legal", severity: "info", title: "משכנתא רשומה לטובת בנק",
    detail: "שכיח מאוד. המשכנתא של המוכר תסולק מכספי התמורה שלכם.",
    action: "ודאו שהכסף שלכם עובר ישירות לבנק של המוכר מול מכתב כוונות לסילוק — לא לחשבון המוכר.", source: SRC.tabu() });
  if (balconyDeviation) add({ code: "LEG-03", layer: "legal", severity: "watch", title: "חריגת בנייה אפשרית",
    detail: "שטח הדירה במודעה גדול מהשטח בתשריט ובהיתר — ככל הנראה מרפסת שנסגרה או תוספת בגג.",
    action: "בקשו מהעירייה את תיק הבניין. שמאי הבנק לא יחשב שטח לא חוקי — ייתכן שהמשכנתא תהיה נמוכה מהצפוי.",
    costImpact: { low: 20_000, high: 120_000, label: "ערך שטח לא מוכר / קנס / הריסה" },
    source: SRC.permits(), sellerQuestion: "האם יש היתר לכל השטח של הדירה, כולל המרפסת הסגורה?" });
  if (inheritance) add({ code: "LEG-05", layer: "legal", severity: "watch", title: "הנכס רשום על שם בעלים שנפטר",
    detail: "המוכרים הם יורשים. העסקה תלויה בצו ירושה או צו קיום צוואה, ובהסכמת כל היורשים.",
    action: "אל תעבירו כסף לפני רישום צו הירושה בטאבו, או שהכסף יוחזק בנאמנות אצל עורך הדין.",
    source: SRC.tabu(), sellerQuestion: "האם יש צו ירושה מאושר, וכל היורשים חותמים על ההסכם?" });
  if (thirdPartyNote) add({ code: "LEG-06", layer: "legal", severity: "critical", title: "הערת אזהרה לטובת צד שלישי",
    detail: "רשומה הערת אזהרה שאינה של בנק — ייתכן שהדירה כבר נמכרה או שועבדה למישהו אחר.",
    action: "עצרו. אל תחתמו ואל תעבירו מקדמה עד שעורך הדין שלכם מקבל הסבר מלא ומסמך מחיקה חתום.",
    source: SRC.tabu(), sellerQuestion: "למי רשומה הערת האזהרה בנסח, ומתי היא תימחק?" });

  // L-04 סביבה
  if (noisy) add({ code: "ENV-02", layer: "environment", severity: road ? "warning" : "watch", title: "רעש תחבורה גבוה",
    detail: road ? "החזית פונה לציר ראשי שמתוכנן להתרחב. רמות רעש של 65+ dB בשעות היום." : "רעש תנועה בינוני-גבוה בשעות העומס.",
    action: "בקרו בדירה ב-08:00 וב-18:00 בימי חול, עם חלונות סגורים ופתוחים. בדקו את כיוון חדרי השינה.",
    costImpact: { low: 15_000, high: 35_000, label: "חלונות אקוסטיים" },
    source: SRC.noise(), sellerQuestion: "האם הותקנו חלונות אקוסטיים בחזית?" });
  if (antenna) add({ code: "ENV-03", layer: "environment", severity: "watch", title: `אנטנה סלולרית במרחק ${r.int(60, 180)} מ'`,
    detail: "מתקן שידור מורשה על גג סמוך. הקרינה נמדדת ומפוקחת, אבל יש קונים שזה מרתיע — וזה משפיע על המכירה בעתיד.",
    action: "אפשר לבקש מהמשרד להגנת הסביבה את דוח המדידה של המתקן.", source: SRC.antennas() });
  if (preSeismicCode) add({ code: "ENV-05", layer: "environment", severity: "watch", title: "נבנה לפני תקן רעידות אדמה (ת\"י 413)",
    detail: `בניין משנת ${buildYear}. לא תוכנן לעמידות ברעידות אדמה לפי התקן העדכני; ייתכן שיש עמודים (קומת קרקע פתוחה).`,
    action: "שלבו מהנדס קונסטרוקציה בבדק הבית (כ-1,500 ₪ נוספים). שאלו את ועד הבית אם נעשה סקר קונסטרוקטיבי.", source: SRC.seismic() });
  add({ code: "ENV-06", layer: "environment", severity: parkM < 300 ? "positive" : "info", title: `גינה ציבורית במרחק ${parkM} מ'`,
    detail: parkM < 300 ? "שטח ירוק בהליכה של פחות מ-5 דקות." : "השטח הירוק הקרוב במרחק הליכה של 5–10 דקות.", source: SRC.xplan() });

  // L-05 ביטחון
  if (mamad) add({ code: "SEC-01", layer: "security", severity: "positive", title: "ממ\"ד בדירה",
    detail: buildYear >= 1993 ? "הבניין נבנה אחרי 1993 — חובת ממ\"ד בכל דירה." : "נוסף ממ\"ד במסגרת חיזוק.",
    action: "ודאו שהממ\"ד לא שונה (פתיחת חלון, הסרת דלת הדף) — בדקו את אישור פיקוד העורף בתיק הבניין.", source: SRC.permits() });
  else add({ code: "SEC-03", layer: "security", severity: "warning", title: "אין ממ\"ד בדירה",
    detail: `הבניין (${buildYear}) נבנה לפני חובת ממ\"ד. המרחב המוגן הקרוב: ${shelterM < 150 ? "מקלט משותף בבניין או מקלט ציבורי צמוד" : `מקלט ציבורי במרחק ${shelterM} מ'`}.`,
    action: `זמן ההתגוננות באזור הוא ${city.responseSec} שניות. ${shelterM / 1.3 > city.responseSec ? "המקלט רחוק מדי להגעה בזמן — חדר המדרגות יהיה המרחב המוגן בפועל." : "אפשר להגיע למקלט בזמן, בתנאי שאין מגבלת ניידות."} בדירות ללא ממ"ד, ביקוש וערך בירידה יחסית.`,
    costImpact: { low: 120_000, high: 250_000, label: "הוספת ממ\"ד פרטי (אם בכלל אפשרי)" },
    source: SRC.hfc(), sellerQuestion: "איפה המרחב המוגן הקרוב, והאם המקלט בבניין תקין ופתוח?" });
  add({ code: "SEC-02", layer: "security", severity: "info", title: `זמן התגוננות ${city.responseSec} שניות`,
    detail: `מקלט ציבורי במרחק ${shelterM} מ' (כ-${Math.round(shelterM / 1.3)} שניות הליכה מהירה).`, source: SRC.shelters() });

  // L-06 שכונה
  const socio = Math.max(1, Math.min(10, city.socio + r.pick([-1, 0, 0, 1])));
  add({ code: "NBH-01", layer: "neighborhood", severity: socio >= 7 ? "positive" : socio >= 5 ? "info" : "watch",
    title: `אשכול חברתי-כלכלי ${socio} מתוך 10`, detail: `שכונת ${neighborhood}. האשכול משקף הכנסה, השכלה ותעסוקה באזור הסטטיסטי.`, source: SRC.cbs() });
  add({ code: "NBH-03", layer: "neighborhood", severity: schools >= 2 ? "positive" : "info", title: `${schools} בתי ספר יסודיים ברדיוס 800 מ'`,
    detail: "אזור הרישום נקבע על ידי העירייה ולא לפי המרחק — הקרוב ביותר אינו בהכרח שלכם.",
    action: "התקשרו למחלקת הרישום בעירייה עם הכתובת המדויקת ובדקו לאיזה בית ספר משויכת הדירה.", source: SRC.schools() });
  if (transit) add({ code: "NBH-02", layer: "neighborhood", severity: "positive", title: `תחנת רכבת קלה / מטרו במרחק ${walkToRail} דק' הליכה`,
    detail: "גישה לתחבורה עתירת נוסעים — יתרון למגורים ולהשכרה.", source: SRC.gtfs() });
  if (!parking) add({ code: "NBH-04", layer: "neighborhood", severity: "watch", title: "אין חניה צמודה",
    detail: "חניה ברחוב באזור עמוס. תו חניה אזורי זמין לתושבים.",
    action: "בדקו חניה בשעות הערב. חניה פרטית באזור נמכרת בדרך כלל ב-150–250 אלף ₪ או נשכרת ב-400–800 ₪ לחודש.",
    costImpact: { low: 150_000, high: 250_000, label: "שווי חניה חסרה" }, source: SRC.arnona() });
  if (!elevator && floor >= 3) add({ code: "NBH-05", layer: "neighborhood", severity: "watch", title: `קומה ${floor} ללא מעלית`,
    detail: "מפחית את קהל הקונים העתידי (משפחות עם עגלות, מבוגרים) ואת הערך בכ-5%.",
    action: "שאלו אם יש היתכנות להתקנת מעלית חיצונית ומה ההשתתפות של כל דירה.", source: SRC.permits(), sellerQuestion: "האם נבדקה התקנת מעלית בבניין?" });


  // L-03 משפטי — בדיקות נוספות (בסגנון דוח קנייני)
  add(lien ? { code: "LEG-07", layer: "legal", severity: "critical", title: "עיקול רשום על הנכס", detail: "נמצא עיקול לטובת נושה במסגרת הליך הוצאה לפועל. עד שיוסר — אי אפשר להעביר את הבעלות.", action: "אין להעביר כסף לפני שעורך הדין מקבל אישור הסרת עיקול או מסדיר תשלום ישיר לנושה מתוך התמורה.", source: SRC.enforcement(), sellerQuestion: "מה מקור העיקול, ומתי הוא יוסר?" }
    : { code: "LEG-07", layer: "legal", severity: "ok", title: "ללא עיקולים, הוצאה לפועל או כינוס נכסים", detail: "לא נמצאו הליכים רשומים נגד הנכס.", source: SRC.enforcement() });
  add(pledge ? { code: "LEG-08", layer: "legal", severity: "watch", title: "משכון רשום ברשם המשכונות", detail: "בדירה שלא בטאבו הזכויות משועבדות ברשם המשכונות (לרוב לבנק של המוכר).", action: "ודאו שהמשכון יוסר בסילוק המשכנתא, ושהבנק שלכם ירשום משכון חדש.", source: SRC.pledges() }
    : { code: "LEG-08", layer: "legal", severity: "ok", title: "אין משכונות רשומים", detail: "לא נמצא שעבוד ברשם המשכונות על שם המוכר לגבי הדירה.", source: SRC.pledges() });
  add({ code: "LEG-09", layer: "legal", severity: parking || storage ? "ok" : "info", title: parking || storage ? `הצמדות רשומות: ${[parking && "חניה", storage && "מחסן"].filter(Boolean).join(" + ")}` : "אין הצמדות רשומות",
    detail: parking || storage ? "ההצמדות מופיעות בצו הבית המשותף ושייכות לדירה." : "חניה או מחסן שהמוכר \"משתמש\" בהם אינם רשומים כשלו.",
    action: parking || storage ? "ודאו שמספר החניה/המחסן בתשריט זהה למה שהראו לכם בסיור." : "אם הוצגה חניה — בקשו לראות אותה בתשריט. בלי רישום, היא לא נמכרת לכם.", source: SRC.tabu() });
  if (parkingNotInPermit) add({ code: "LEG-10", layer: "legal", severity: "watch", title: "החניה לא מופיעה בהיתר הבנייה", detail: "החניה רשומה כהצמדה אבל לא סומנה בהיתר המקורי — ייתכן שנוספה בדיעבד.", action: "בדקו בתיק הבניין אם יש היתר לחניה. אחרת השמאי עלול לא להכיר בה.", source: SRC.buildingFile() });
  add(balconyDeviation ? { code: "LEG-12", layer: "legal", severity: "info", title: "פער שטח: טאבו מול בפועל", detail: `שטח רשום ${areaSqm - r.int(6, 14)} מ"ר מול כ-${areaSqm} מ"ר בפועל.`, action: "השמאי והבנק יתייחסו לשטח הרשום וההיתר — לא למודעה.", source: SRC.tabu() }
    : { code: "LEG-12", layer: "legal", severity: "ok", title: "השטח הרשום תואם את המצב בפועל", detail: "לא נמצא פער מהותי בין הנסח, התשריט ושטח הדירה.", source: SRC.tabu() });
  add({ code: "LEG-13", layer: "legal", severity: buildYear >= 1990 ? "ok" : "info", title: buildYear >= 1990 ? "טופס 4 / תעודת גמר בתיק הבניין" : "בניין ישן — ייתכן שאין טופס 4 בתיק",
    detail: buildYear >= 1990 ? "הבניין קיבל אישור אכלוס." : "בבניינים מלפני 1990 נפוץ שאין תעודת גמר סרוקה. זה לא בהכרח בעיה, אבל כדאי לוודא שאין צו או הערה פתוחה.", source: SRC.buildingFile() });
  add({ code: "LEG-14", layer: "legal", severity: "ok", title: "תשריט הבית המשותף תואם את החלוקה", detail: "מיקום הדירה, ההצמדות והחלקים ברכוש המשותף תואמים את הרישום.", source: SRC.tabu() });

  // L-02 תכנון — זכויות ומבנה
  if (unusedRights) add({ code: "PLN-08", layer: "planning", severity: "positive", title: `זכויות בנייה לא מנוצלות (כ-${unusedSqm} מ"ר לדירה)`,
    detail: "לפי התוכנית החלה על המגרש נותרו זכויות בנייה שלא מומשו — פוטנציאל להרחבה או לעסקת התחדשות.",
    action: "בקשו מהוועדה המקומית תיק מידע תכנוני. מימוש דורש הסכמת בעלי הדירות והיתר.", costImpact: { low: -unusedSqm * 6_000, high: -unusedSqm * 12_000, label: "ערך פוטנציאלי (לא ודאי)" }, source: SRC.xplan() });
  add(dangerousBuilding ? { code: "PLN-09", layer: "planning", severity: "critical", title: "הבניין הוכרז מבנה מסוכן", detail: "קיים צו מבנה מסוכן. ייתכנו הגבלות שימוש, חיוב בתיקונים דחופים ואי-מתן משכנתא.", action: "אל תתקדמו לפני קבלת דוח קונסטרוקטור ומצב הטיפול בצו מהעירייה.", source: SRC.dangerous() }
    : conservation ? { code: "PLN-09", layer: "planning", severity: "info", title: "מבנה לשימור", detail: "הבניין ברשימת השימור — יש הגבלות על שינויים בחזית ובתוספות, לפעמים בתמורה להקלות.", action: "בדקו מה מותר לשפץ לפני שאתם מתכננים שינויים.", source: SRC.dangerous() }
    : { code: "PLN-09", layer: "planning", severity: "ok", title: "אין צו מבנה מסוכן ואין הכרזת שימור", detail: "לא נמצא רישום של הבניין ברשימות המבנים המסוכנים או לשימור.", source: SRC.dangerous() });

  // L-04 סביבה — מפגעים
  add(contaminated ? { code: "ENV-07", layer: "environment", severity: "watch", title: "קרקע עם חשד לזיהום בסביבה", detail: "אתר עם היסטוריה תעשייתית במרחק כ-300 מ' מסומן לסקר קרקע.", action: "רלוונטי בעיקר לבנייה חדשה במגרש. שאלו את העירייה על סטטוס הטיפול.", source: SRC.soil() }
    : { code: "ENV-07", layer: "environment", severity: "ok", title: "ללא קרקע מזוהמת מוכרת בסביבה", detail: "לא נמצא אתר מסומן ברדיוס 500 מ'.", source: SRC.soil() });
  add(powerLine ? { code: "ENV-08", layer: "environment", severity: "watch", title: "קו מתח עליון במרחק כ-90 מ'", detail: "קו חשמל ראשי עובר ליד הבניין. רמות השדה המגנטי נמדדות ומפוקחות.", action: "אפשר לבקש מדידת קרינה (כמה מאות ₪) לפני החתימה.", source: SRC.power() }
    : { code: "ENV-08", layer: "environment", severity: "ok", title: "אין קווי מתח עליון ב-150 מ'", detail: "", source: SRC.power() });
  add(factories ? { code: "ENV-09", layer: "environment", severity: "watch", title: `${factories} מפעלים עם היתר פליטה ב-1 ק"מ`, detail: "מפעלים שמחזיקים היתר לפליטת מזהמים לאוויר. ההיתר כולל ערכי סף ופיקוח.", action: "בדקו את כיוון הרוח השכיח וביקרו באזור בשעות שונות.", source: SRC.emissions() }
    : { code: "ENV-09", layer: "environment", severity: "ok", title: "אין מפעלים עם היתר פליטה ב-1 ק\"מ", detail: "", source: SRC.emissions() });
  add(fuelStation ? { code: "ENV-10", layer: "environment", severity: "watch", title: "תחנת דלק במרחק כ-80 מ'", detail: "ריחות דלק, תנועת מכליות ותאורה בלילה.", source: SRC.fuel() }
    : { code: "ENV-10", layer: "environment", severity: "ok", title: "אין תחנת דלק ב-150 מ'", detail: "", source: SRC.fuel() });
  if (gasPipe) add({ code: "ENV-12", layer: "environment", severity: "info", title: "קו גז טבעי תת-קרקעי בסביבה", detail: "תוואי קו הולכה ברחוב סמוך. מוסדר בתמ\"א ומפוקח.", source: SRC.xplan() });
  add({ code: "ENV-11", layer: "environment", severity: nightDb >= 55 ? "watch" : "ok", title: `רעש לילה משוער: ${nightDb} dB`, detail: nightDb >= 55 ? "מעל ההמלצה לאזורי מגורים בלילה (כ-55 dB)." : "רמת רעש לילה נמוכה יחסית.", source: SRC.noise() });

  // L-05 ביטחון
  add({ code: "SEC-04", layer: "security", severity: sheltersNear >= 2 ? "ok" : "info", title: `${sheltersNear} מקלטים ציבוריים ברדיוס 300 מ'`, detail: "לפי שכבת המקלטים של הרשות המקומית.", source: SRC.shelters() });

  // L-06 שכונה — שירותים
  add({ code: "NBH-06", layer: "neighborhood", severity: meitzavDelta >= 4 ? "positive" : meitzavDelta <= -6 ? "watch" : "info",
    title: `בית הספר המשויך: מיצ"ב ${meitzavDelta >= 0 ? "+" : ""}${meitzavDelta} נק' מול הממוצע הארצי`,
    detail: `ציוני מיצ"ב (מתמטיקה, אנגלית, עברית) של בית הספר היסודי באזור הרישום, לעומת הממוצע הארצי. ${kindergartens} גני ילדים ו${r.chance(0.7) ? "טיפת חלב" : "מרכז הורות"} ברדיוס 1 ק"מ.`,
    action: "אמתו את שיוך הכתובת מול מחלקת החינוך — אזורי רישום משתנים.", source: SRC.meitzav() });
  add({ code: "NBH-07", layer: "neighborhood", severity: busStops >= 10 && peakFreq <= 8 ? "positive" : "info", title: `${busStops} תחנות אוטובוס ב-500 מ' · ${busLines} קווים`,
    detail: `תדירות בשעת שיא: אוטובוס כל ${peakFreq} דק' בממוצע. רכבת ${trainM >= 1000 ? `${(trainM / 1000).toFixed(1)} ק"מ` : `${trainM} מ'`}. Walk Score ${walkScore}.`, source: SRC.gtfs() });
  add({ code: "NBH-08", layer: "neighborhood", severity: "info", title: `${clinics} מרפאות ו-${pharmacies} בתי מרקחת ב-1 ק"מ`, detail: "", source: SRC.health() });
  add({ code: "NBH-09", layer: "neighborhood", severity: crimeDelta >= 15 ? "watch" : crimeDelta <= -15 ? "positive" : "info",
    title: `פשיעה ${crimeDelta >= 0 ? `גבוהה ב-${crimeDelta}%` : `נמוכה ב-${-crimeDelta}%`} מהממוצע הארצי`, detail: "תיקי רכוש ואלימות לאלף תושבים באזור התחנה, לעומת הממוצע הארצי.", source: SRC.police() });
  add({ code: "NBH-10", layer: "neighborhood", severity: "info", title: `ארנונה: סיווג מגורים · כ-${Math.round(city.arnona * 12)} ₪ למ"ר לשנה`, detail: `כ-${Math.round((city.arnona * areaSqm) / 10) * 10} ₪ לחודש לדירה. הנחות לפי מבחני זכאות.`, source: SRC.arnona() });

  const area = { busStops, busLines, peakFreq, trainM, kindergartens, clinics, pharmacies, meitzavDelta, crimeDelta, walkScore, sheltersNear, nightDb, schools, parkM, renovatedRecently, factories, socio };

  return { target, city, areaPpsqm, trend, comps, plans, findings: F, daysOnMarket, area, flags: { renewal, mamad, preSeismicCode, tower, road, transit, lease, notInTabu, balconyDeviation, noisy, inheritance } };
}
