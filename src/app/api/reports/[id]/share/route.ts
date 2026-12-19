import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { canSeeFull } from "@/lib/access";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";
const Body = z.object({ days: z.union([z.literal(1), z.literal(7), z.literal(30)]).default(7) });

// יצירת קישור שיתוף מוגבל לגרסה הנוכחית של התדריך. רק מי שרואה את התדריך המלא יכול לשתף אותו.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await store.getReport(id);
  if (!r) return Response.json({ error: "התדריך לא נמצא" }, { status: 404 });
  if (!(await canSeeFull(id, { sample: r.sample }))) return Response.json({ error: "שיתוף זמין אחרי פתיחת התדריך המלא" }, { status: 403 });
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "תוקף לא תקין" }, { status: 400 });

  const token = randomBytes(18).toString("base64url");
  const revokeKey = randomBytes(24).toString("base64url");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + parsed.data.days * 86_400_000).toISOString();
  // עותק קפוא: עדכון התדריך אחר כך לא משנה את מה שהמקבל רואה. בלי פרטי מימון אישיים.
  const snapshot = structuredClone(r);
  snapshot.target = { ...snapshot.target, equity: undefined, monthlyIncome: undefined };
  await store.saveShare({ token, reportId: id, snapshot, createdAt: now.toISOString(), expiresAt, revokeHash: createHash("sha256").update(revokeKey).digest("hex") });
  return Response.json({ token, url: `/s/${token}`, expiresAt, revokeKey });
}
