import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { paymentProvider } from "@/lib/payments";
import { store } from "@/lib/store";

const Body = z.object({
  plan: z.enum(["report", "docs", "investor", "pro"]),
  email: z.string().email(),
  fullName: z.string().max(80).optional(),
  phone: z.string().max(20).optional(),
  reportId: z.string().uuid().optional(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "נא להזין אימייל תקין" }, { status: 400 });
  if (parsed.data.reportId && !(await store.getReport(parsed.data.reportId)))
    return NextResponse.json({ error: "התדריך לא נמצא" }, { status: 404 });

  const provider = paymentProvider();
  const purchaseId = randomUUID();
  await store.savePurchase({
    id: purchaseId,
    email: parsed.data.email.toLowerCase(),
    reportId: parsed.data.reportId,
    plan: parsed.data.plan,
    provider: provider.id,
    providerRef: "",
    status: "pending",
    createdAt: new Date().toISOString(),
  });

  try {
    const result = await provider.createCheckout({ purchaseId, ...parsed.data });
    return NextResponse.json({ purchaseId, ...result });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
