// תשלום מדומה (דמו בלבד): מסמן כשולם ומעביר להשלמה.
import { NextResponse } from "next/server";
import { paymentProvider } from "@/lib/payments";
import { store } from "@/lib/store";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const id = url.searchParams.get("p") ?? "";
  const p = await store.getPurchase(id);
  if (!p || p.provider !== "mock" || paymentProvider().id !== "mock") return NextResponse.json({ error: "לא נמצא" }, { status: 404 });
  await store.markPaid(id, `mock_${Date.now()}`);
  return NextResponse.redirect(new URL(`/checkout/complete?p=${id}`, url));
}
