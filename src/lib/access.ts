// גישה לתדריך בתשלום: עוגייה חתומה (HMAC) שמחזיקה את מזהי הרכישות של הדפדפן.
// מחליפה את ?email= — אי אפשר לזייף אותה בלי APP_SECRET.
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { store } from "./store";

export const ACCESS_COOKIE = "homint_access";
const secret = () => process.env.APP_SECRET || "dev-only-secret-change-me";

interface Grant { p: string[]; e: string[] }

const sign = (data: string) => createHmac("sha256", secret()).update(data).digest("base64url");

export function encodeGrant(g: Grant) {
  const data = Buffer.from(JSON.stringify(g)).toString("base64url");
  return `${data}.${sign(data)}`;
}

export function decodeGrant(v?: string): Grant {
  if (!v) return { p: [], e: [] };
  const [data, sig] = v.split(".");
  if (!data || !sig) return { p: [], e: [] };
  const a = Buffer.from(sign(data)), b = Buffer.from(sig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { p: [], e: [] };
  try {
    const g = JSON.parse(Buffer.from(data, "base64url").toString()) as Grant;
    return { p: g.p ?? [], e: g.e ?? [] };
  } catch {
    return { p: [], e: [] };
  }
}

export async function currentGrant() {
  return decodeGrant((await cookies()).get(ACCESS_COOKIE)?.value);
}

/** מוסיף רכישה לעוגייה. לקרוא רק מ-Route Handler / Server Action. */
export async function addPurchaseToGrant(purchaseId: string, email: string, subscription: boolean) {
  const jar = await cookies();
  const g = decodeGrant(jar.get(ACCESS_COOKIE)?.value);
  if (!g.p.includes(purchaseId)) g.p = [...g.p, purchaseId].slice(-50);
  if (subscription && !g.e.includes(email)) g.e = [...g.e, email].slice(-5);
  jar.set(ACCESS_COOKIE, encodeGrant(g), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365,
  });
}

export async function canSeeFull(reportId: string, opts: { sample?: boolean } = {}) {
  if (opts.sample) return true;
  const g = await currentGrant();
  return store.hasPaidAccess(reportId, g.p, g.e);
}
