import { NextResponse } from "next/server";
import { store } from "@/lib/store";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const p = await store.getPurchase((await params).id);
  return NextResponse.json({ status: p?.status ?? "missing" });
}
