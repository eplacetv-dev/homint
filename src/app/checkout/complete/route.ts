// נקודת החזרה מהסליקה: אם התשלום אומת (webhook / מדומה) — פותחים גישה בעוגייה ומעבירים לתדריך.
import { NextResponse } from "next/server";
import { addPurchaseToGrant } from "@/lib/access";
import { store } from "@/lib/store";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const id = url.searchParams.get("p") ?? "";
  const p = await store.getPurchase(id);
  if (!p) return NextResponse.redirect(new URL("/", url));
  if (p.status !== "paid") return NextResponse.redirect(new URL(`/checkout/success?p=${id}`, url));
  await addPurchaseToGrant(p.id, p.email, p.plan === "investor" || p.plan === "pro");
  return NextResponse.redirect(new URL(p.reportId ? `/report/${p.reportId}?welcome=${p.plan === "docs" ? "docs" : "1"}` : "/?subscribed=1", url));
}
