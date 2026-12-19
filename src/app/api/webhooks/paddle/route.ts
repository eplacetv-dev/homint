import { NextResponse } from "next/server";
import { paddle } from "@/lib/payments/paddle";
import { store } from "@/lib/store";

export async function POST(req: Request) {
  const raw = await req.text(); // חייב להיות הגוף הגולמי לצורך אימות החתימה
  try {
    const out = await paddle.handleWebhook(raw, req.headers);
    if (out.purchaseId && out.status !== "ignored") await store.setStatus(out.purchaseId, out.status, out.providerRef);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
