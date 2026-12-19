import { randomUUID } from "node:crypto";
import { z } from "zod";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";
const Body = z.object({
  field: z.string().trim().min(1).max(60),
  note: z.string().trim().min(5, "כתבו כמה מילים על הטעות").max(1000),
  email: z.string().trim().email("כתובת מייל לא תקינה").max(120).optional().or(z.literal("").transform(() => undefined)),
});

// F17 — פנייה לתיקון מידע. נשמרת בנפרד: לא משנה את התדריך, דוחות של אחרים או נתונים ציבוריים.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await store.getReport(id))) return Response.json({ error: "התדריך לא נמצא" }, { status: 404 });
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: p.error.issues[0]?.message ?? "פרטים לא תקינים" }, { status: 400 });
  const c = { id: randomUUID().slice(0, 8).toUpperCase(), reportId: id, ...p.data, createdAt: new Date().toISOString(), status: "received" as const };
  await store.addCorrection(c);
  return Response.json({ id: c.id, status: c.status });
}
