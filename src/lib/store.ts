// שכבת אחסון. בפיתוח ובפיילוט: קובץ JSON מקומי (.data/store.json) עם מטמון בזיכרון.
// בפרודקשן: Postgres לפי db/schema.sql — להחליף את המימוש כאן, החתימות נשארות זהות.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Report } from "./types";

export interface Purchase {
  id: string;
  email: string;
  reportId?: string;
  plan: "report" | "docs" | "investor" | "pro";
  provider: "paddle" | "grow" | "mock";
  providerRef: string;
  status: "pending" | "paid" | "refunded" | "canceled";
  createdAt: string;
}

export interface Watch { id: string; email: string; reportId: string; createdAt: string; expiresAt: string }
export interface Lead { email: string; source: string; createdAt: string }
/** קישור שיתוף מוגבל (F43): עותק קפוא של גרסת התדריך, תפוגה, וביטול במפתח שרק היוצר מחזיק */
export interface Share { token: string; reportId: string; snapshot: Report; createdAt: string; expiresAt: string; revokedAt?: string; revokeHash: string }
/** פנייה לתיקון מידע (F17) — נשמרת בנפרד ולא משנה את התדריך או נתונים ציבוריים */
export interface Correction { id: string; reportId: string; field: string; note: string; email?: string; createdAt: string; status: "received" | "in-review" | "fixed" | "rejected" }

interface Db { reports: Record<string, Report>; purchases: Record<string, Purchase>; watches: Record<string, Watch>; leads: Lead[]; shares: Record<string, Share>; corrections: Record<string, Correction> }

const FILE = process.env.STORE_FILE ?? join(process.cwd(), ".data", "store.json");
const g = globalThis as unknown as { __homint?: Db };

function load(): Db {
  if (g.__homint) return g.__homint;
  let db: Db = { reports: {}, purchases: {}, watches: {}, leads: [], shares: {}, corrections: {} };
  try {
    db = { ...db, ...JSON.parse(readFileSync(FILE, "utf8")) };
  } catch { /* קובץ חדש */ }
  g.__homint = db;
  return db;
}

let timer: NodeJS.Timeout | undefined;
function persist() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      mkdirSync(dirname(FILE), { recursive: true });
      writeFileSync(FILE + ".tmp", JSON.stringify(load()));
      renameSync(FILE + ".tmp", FILE);
    } catch (e) {
      console.error("store persist failed", e);
    }
  }, 50);
}

export const store = {
  saveReport: async (r: Report) => { load().reports[r.id] = r; persist(); },
  getReport: async (id: string) => load().reports[id] ?? null,
  findSample: async () => Object.values(load().reports).filter((r) => r.sample).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null,
  savePurchase: async (p: Purchase) => { load().purchases[p.id] = p; persist(); },
  getPurchase: async (id: string) => load().purchases[id] ?? null,
  setStatus: async (id: string, status: Purchase["status"], providerRef?: string) => {
    const db = load();
    const p = db.purchases[id];
    if (p) { db.purchases[id] = { ...p, status, providerRef: providerRef ?? p.providerRef }; persist(); }
    return db.purchases[id] ?? null;
  },
  markPaid: async (id: string, providerRef: string) => store.setStatus(id, "paid", providerRef),
  /** גישה לתדריך מלא: רכישה ששולמה של התדריך הזה, או מנוי פעיל של אותו אימייל */
  hasPaidAccess: async (reportId: string, purchaseIds: string[], emails: string[]) =>
    Object.values(load().purchases).some(
      (p) => p.status === "paid" && (
        (p.reportId === reportId && purchaseIds.includes(p.id)) ||
        ((p.plan === "investor" || p.plan === "pro") && emails.includes(p.email))
      ),
    ),
  addWatch: async (w: Watch) => { load().watches[w.id] = w; persist(); },
  addLead: async (l: Lead) => { load().leads.push(l); persist(); },
  saveShare: async (sh: Share) => { load().shares[sh.token] = sh; persist(); },
  getShare: async (token: string) => load().shares[token] ?? null,
  revokeShare: async (token: string) => {
    const sh = load().shares[token];
    if (sh && !sh.revokedAt) { sh.revokedAt = new Date().toISOString(); sh.snapshot = { ...sh.snapshot, layers: [], pois: [], plans: [] }; persist(); }
    return sh ?? null;
  },
  addCorrection: async (c: Correction) => { load().corrections[c.id] = c; persist(); },
  getCorrection: async (id: string) => load().corrections[id] ?? null,
};
