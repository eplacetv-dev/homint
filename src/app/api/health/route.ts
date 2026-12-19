// בדיקת חיים קלה לשרת (Docker / מוניטור) — לא פונה למקורות חיצוניים
export const dynamic = "force-dynamic";
export function GET() {
  return Response.json({ ok: true, at: new Date().toISOString() });
}
