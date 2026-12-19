import { canSeeFull } from "@/lib/access";
import { checklist } from "@/lib/checklist";
import { costBreakdown } from "@/lib/finance";
import { fitData } from "@/lib/fit";
import { planStage } from "@/lib/plan-stage";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

// F41 — נתוני השוואה לעד 5 תדריכים. שדות בתשלום חוזרים רק לתדריך שנפתח.
export async function GET(req: Request) {
  const ids = [...new Set((new URL(req.url).searchParams.get("ids") ?? "").split(",").map((x) => x.trim()).filter(Boolean))].slice(0, 5);
  const rows = await Promise.all(ids.map(async (id) => {
    const r = await store.getReport(id);
    if (!r) return { id, missing: true as const };
    const full = await canSeeFull(id, { sample: r.sample });
    const t = r.target, m = r.market, pois = r.pois ?? [];
    const near = (k: string[]) => { const d = pois.filter((p) => k.includes(p.kind)).map((p) => p.d).sort((a, b) => a - b)[0]; return d == null ? undefined : Math.round(d); };
    const count = (k: string[], within: number) => pois.filter((p) => k.includes(p.kind) && p.d <= within).length;
    const price = t.askingPrice ?? m?.fairPrice;
    const cost = price ? costBreakdown({ price, purpose: t.purpose, equity: t.equity, monthlyIncome: t.monthlyIncome, withBroker: true }) : null;
    const fixed = r.monthly ? r.monthly.arnona + r.monthly.vaad + r.monthly.insurance + r.monthly.maintenanceReserve : 0;
    const alert = Number(r.layers.flatMap((l) => l.findings).find((f) => f.code === "SEC-01" || f.code === "SEC-02")?.title.match(/(\d+)\s*שניות/)?.[1] ?? NaN);
    const stages = r.plans.filter((p) => p.distanceM <= 500).map(planStage);
    const log = r.scanLog ?? [];
    return {
      id, address: `${t.normalizedAddress}, ${t.city}`, createdAt: r.createdAt, full, demo: !!r.demo,
      askingPrice: t.askingPrice, areaSqm: t.areaSqm, areaSource: t.areaSource, rooms: t.rooms, floor: t.floor, totalFloors: t.totalFloors,
      buildYear: t.buildYear, propertyType: t.propertyType, elevator: t.elevator, parking: t.parking, mamad: t.mamad,
      score: r.overallScore, verdict: r.verdict,
      fairPrice: full ? m?.fairPrice : undefined, gapPct: full ? m?.askingGapPct : undefined, compsCount: full ? m?.compsCount : undefined,
      monthly: cost ? Math.round(cost.payment + fixed) : undefined,
      school: near(["school"]), kinder: near(["kinder"]), schools800: count(["school", "kinder"], 800),
      bus: near(["bus", "brt"]), bus400: count(["bus", "brt"], 400), rail: near(["rail", "lrt"]),
      shelter: near(["shelter"]), alertSec: Number.isFinite(alert) ? alert : undefined,
      plans: full ? { approved: stages.filter((s) => s === "approved").length, deposit: stages.filter((s) => s === "deposit").length, planning: stages.filter((s) => s === "planning").length, national: stages.filter((s) => s === "national").length } : undefined,
      quality: log.length ? { ok: log.filter((e) => e.ok).length, total: log.length } : undefined,
      fit: fitData(r),
      tasks: checklist(r).map((i) => i.id),
    };
  }));
  return Response.json({ rows }, { headers: { "cache-control": "no-store" } });
}
