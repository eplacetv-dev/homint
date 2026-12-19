import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { store } from "@/lib/store";
import { ReportView } from "./report-view";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ welcome?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await store.getReport((await params).id);
  return { title: r ? `תדריך · ${r.target.normalizedAddress}, ${r.target.city} — הומינט` : "תדריך — הומינט", robots: { index: false } };
}

export default async function ReportPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { welcome } = await searchParams;
  const r = await store.getReport(id);
  if (!r) notFound();
  return <ReportView r={r} welcome={welcome} />;
}
