// "מעקב כתובת": נרשמים לעדכון כשמשהו משתנה סביב הנכס (תוכנית חדשה, עסקה, היתר) — 90 יום.
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { store } from "@/lib/store";

const Body = z.object({ email: z.string().email(), reportId: z.string().uuid() });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "נא להזין אימייל תקין" }, { status: 400 });
  if (!(await store.getReport(parsed.data.reportId))) return NextResponse.json({ error: "התדריך לא נמצא" }, { status: 404 });
  const now = new Date();
  await store.addWatch({ id: randomUUID(), ...parsed.data, createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + 90 * 864e5).toISOString() });
  return NextResponse.json({ ok: true });
}
