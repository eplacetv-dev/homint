// מפענח עסקאות שהודבקו מ-nadlan.gov.il / אקסל / גוגל שיטס. עובד עם או בלי שורת כותרת.
export interface ParsedComp { address?: string; date?: string; rooms?: number; areaSqm: number; floor?: number; price: number }

const ORDINAL: Record<string, number> = {
  "מרתף": -1, "קרקע": 0, "ראשונה": 1, "שניה": 2, "שנייה": 2, "שלישית": 3, "רביעית": 4, "חמישית": 5, "שישית": 6, "שביעית": 7,
  "שמינית": 8, "תשיעית": 9, "עשירית": 10, "אחת עשרה": 11, "שתים עשרה": 12, "שלוש עשרה": 13, "ארבע עשרה": 14, "חמש עשרה": 15,
};

const num = (s: string) => {
  const m = s.replace(/[₪,\s]/g, "").match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : NaN;
};

function floorOf(s: string): number | undefined {
  const t = s.trim();
  for (const [w, n] of Object.entries(ORDINAL)) if (t.includes(w)) return n;
  const n = num(t);
  return Number.isFinite(n) && n >= -3 && n <= 120 ? n : undefined;
}

function dateOf(s: string): string | undefined {
  let m = s.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/);
  if (m) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return `${y}-${String(m[2]).padStart(2, "0")}`;
  }
  m = s.match(/(20\d\d)[./-](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}`;
  m = s.match(/\b(\d{1,2})[./-](20\d\d)\b/);
  if (m) return `${m[2]}-${m[1].padStart(2, "0")}`;
  return undefined;
}

const KEYS: [keyof ParsedComp, RegExp][] = [
  ["price", /מחיר|תמורה|סכום|שווי/],
  ["areaSqm", /שטח|מ"ר|מ״ר|מטר/],
  ["rooms", /חדר/],
  ["floor", /קומה/],
  ["date", /תאריך|מועד/],
  ["address", /כתובת|רחוב/],
];

export function parseComps(text: string): ParsedComp[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return [];
  const split = (l: string) => (l.includes("\t") ? l.split("\t") : l.includes(";") ? l.split(";") : l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)|\s{2,}/)).map((c) => c.replace(/^"|"$/g, "").trim());

  // שורת כותרת?
  let map: Partial<Record<keyof ParsedComp, number>> | null = null;
  let start = 0;
  for (let i = 0; i < Math.min(lines.length, 5); i++) {
    const cells = split(lines[i]);
    const m: Partial<Record<keyof ParsedComp, number>> = {};
    cells.forEach((c, idx) => { for (const [k, re] of KEYS) if (m[k] == null && re.test(c)) { m[k] = idx; break; } });
    if (m.price != null && m.areaSqm != null) { map = m; start = i + 1; break; }
  }

  const out: ParsedComp[] = [];
  for (const line of lines.slice(start)) {
    const cells = split(line);
    let c: Partial<ParsedComp> = {};
    if (map) {
      const get = (k: keyof ParsedComp) => (map![k] != null ? cells[map![k]!] ?? "" : "");
      c = { price: num(get("price")), areaSqm: num(get("areaSqm")), rooms: num(get("rooms")) || undefined,
        floor: get("floor") ? floorOf(get("floor")) : undefined, date: dateOf(get("date")), address: get("address") || undefined };
    } else {
      // בלי כותרות: זיהוי לפי צורת הערכים
      const rest: string[] = [];
      for (const cell of cells) {
        const d = dateOf(cell);
        if (d && !c.date) { c.date = d; continue; }
        const n = num(cell);
        if (/[א-ת]/.test(cell) && !/^[\d\s.,₪-]+$/.test(cell)) {
          if (/^(קומה|קרקע|מרתף)|ראשונה|שני[יה]|שלישית|רביעית|חמישית/.test(cell)) c.floor ??= floorOf(cell);
          else c.address ??= cell;
          continue;
        }
        if (Number.isFinite(n) && n >= 100_000) { c.price ??= n; continue; }
        rest.push(cell);
      }
      const nums = rest.map(num).filter((n) => Number.isFinite(n));
      const area = nums.find((n) => n >= 20 && n <= 600);
      if (area) { c.areaSqm = area; nums.splice(nums.indexOf(area), 1); }
      const rooms = nums.find((n) => n >= 1 && n <= 12 && (n % 1 === 0.5 || n % 1 === 0));
      if (rooms != null) { c.rooms = rooms; nums.splice(nums.indexOf(rooms), 1); }
      if (nums.length && c.floor == null) c.floor = nums.find((n) => n >= -2 && n <= 60);
    }
    if (c.price && c.areaSqm && Number.isFinite(c.price) && Number.isFinite(c.areaSqm) && c.price >= 50_000 && c.areaSqm >= 15)
      out.push({ ...c, price: Math.round(c.price), areaSqm: c.areaSqm } as ParsedComp);
  }
  return out.slice(0, 60);
}
