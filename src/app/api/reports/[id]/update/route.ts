// עדכון תדריך קיים: עסקאות השוואה (מ-nadlan.gov.il) ופרטי נכס. בונה מחדש מנתוני אמת ושומר באותו מזהה.
import { NextResponse } from "next/server";
import { z } from "zod";
import { canSeeFull } from "@/lib/access";
import { rebuildReport } from "@/lib/report-engine";
import { store } from "@/lib/store";

const Comp = z.object({
  address: z.string().max(120).optional(),
  date: z.string().max(20).optional(),
  rooms: z.number().min(0).max(20).optional(),
  areaSqm: z.number().min(15).max(1000),
  floor: z.number().int().min(-2).max(120).optional(),
  price: z.number().min(50_000).max(200_000_000),
});
const Body = z.object({
  comps: z.array(Comp).max(60).optional(),
  askingPrice: z.number().min(100_000).max(200_000_000).optional(),
  areaSqm: z.number().positive().max(2000).optional(),
  rooms: z.number().positive().max(20).optional(),
  floor: z.number().int().min(-2).max(120).optional(),
  totalFloors: z.number().int().min(1).max(150).optional(),
  buildYear: z.number().int().min(1900).max(2030).optional(),
  parking: z.boolean().optional(),
  elevator: z.boolean().optional(),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const prev = await store.getReport(id);
  if (!prev) return NextResponse.json({ error: "התדריך לא נמצא" }, { status: 404 });
  if (prev.demo) return NextResponse.json({ error: "זה תדריך לדוגמה — צרו תדריך לכתובת אמיתית כדי לעדכן אותו" }, { status: 400 });
  if (!(await canSeeFull(id, { sample: prev.sample }))) return NextResponse.json({ error: "עדכון התדריך זמין בתדריך המלא" }, { status: 402 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "פרטים לא תקינים" }, { status: 400 });
  try {
    const next = await rebuildReport(prev, parsed.data);
    await store.saveReport(next);
    return NextResponse.json({ ok: true, overallScore: next.overallScore });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
