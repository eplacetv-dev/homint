// תדריך לדוגמה — פתוח לכולם. נבנה פעם אחת ונשמר.
import { NextResponse } from "next/server";
import { buildReport } from "@/lib/report-engine";
import { extrasFor } from "@/lib/live-report";
import { store } from "@/lib/store";

export async function GET(req: Request) {
  let r = await store.findSample();
  if (!r || !r.extras) {
    r = await buildReport({ address: "ביאליק 24, רמת גן", askingPrice: 3_490_000, areaSqm: 96, rooms: 4, floor: 3, buildYear: 1972, purpose: "residence", equity: 1_100_000, monthlyIncome: 32_000 }, { sample: true });
    r.sample = true;
    // שכבת הנתונים הציבוריים (מדד, פשיעה, אוויר, ייעודי קרקע) — אמיתית לכתובת גם בתדריך לדוגמה
    r.extras = await extrasFor(r.target.lat, r.target.lng, r.target.city, r.target.neighborhood).catch(() => undefined);
    await store.saveReport(r);
  }
  return NextResponse.redirect(new URL(`/report/${r.id}`, req.url));
}
