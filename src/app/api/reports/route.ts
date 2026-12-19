import { NextResponse } from "next/server";
import { ReportBody } from "@/lib/report-input";
import { buildReport } from "@/lib/report-engine";
import { store } from "@/lib/store";

const Body = ReportBody;

// יוצר תדריך מלא ושומר אותו; הדף מציג את החלקים החינמיים עד לתשלום.
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "פרטים לא תקינים" }, { status: 400 });

  try {
    const full = await buildReport(parsed.data);
    await store.saveReport(full);
    return NextResponse.json({ id: full.id, overallScore: full.overallScore, verdict: full.verdict });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
