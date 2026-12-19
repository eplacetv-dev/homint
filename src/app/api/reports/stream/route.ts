import { buildReport } from "@/lib/report-engine";
import { store } from "@/lib/store";
import { ReportBody as Body } from "@/lib/report-input";

export const dynamic = "force-dynamic";

// סריקה חיה: כל מקור שעונה נשלח מיד ללקוח כשורת NDJSON, ובסוף — מזהה התדריך.
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return Response.json({ error: parsed.error.issues[0]?.message ?? "פרטים לא תקינים" }, { status: 400 });

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(ctrl) {
      const send = (o: unknown) => { try { ctrl.enqueue(enc.encode(JSON.stringify(o) + "\n")); } catch { /* הלקוח סגר */ } };
      const t0 = Date.now();
      try {
        const full = await buildReport(parsed.data, { onEvent: (e) => send({ type: "source", ...e }) });
        await store.saveReport(full);
        send({ type: "done", id: full.id, score: full.overallScore, verdict: full.verdict, ms: Date.now() - t0 });
      } catch (e) {
        send({ type: "error", error: (e as Error).message });
      }
      ctrl.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}
