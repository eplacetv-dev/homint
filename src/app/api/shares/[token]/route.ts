import { createHash, timingSafeEqual } from "node:crypto";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

// ביטול קישור שיתוף — דורש את מפתח הביטול שקיבל היוצר
export async function DELETE(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const sh = await store.getShare(token);
  const key = req.headers.get("x-revoke-key") ?? "";
  if (!sh) return Response.json({ error: "הקישור לא נמצא" }, { status: 404 });
  const a = Buffer.from(createHash("sha256").update(key).digest("hex")), b = Buffer.from(sh.revokeHash);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return Response.json({ error: "אין הרשאה לבטל את הקישור" }, { status: 403 });
  await store.revokeShare(token);
  return Response.json({ ok: true });
}
