import type { Metadata } from "next";
import Link from "next/link";
import { store } from "@/lib/store";
import { ReportView } from "@/app/report/[id]/report-view";

type Props = { params: Promise<{ token: string }> };
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "תדריך משותף — הומינט", robots: { index: false, follow: false }, referrer: "no-referrer" };

// תצוגת קישור משותף (F43): גרסה קפואה, לקריאה בלבד, עד תום התוקף או ביטול
export default async function SharedReport({ params }: Props) {
  const sh = await store.getShare((await params).token);
  const live = sh && !sh.revokedAt && new Date(sh.expiresAt) > new Date();
  if (!sh || !live) {
    return (
      <main id="main" className="wrap stack" style={{ "--gap": "14px", padding: "80px 20px", maxWidth: 640 } as React.CSSProperties}>
        <h1 className="display" style={{ fontSize: 32 }}>הקישור כבר לא פעיל</h1>
        <p className="soft">{sh?.revokedAt ? "מי ששיתף את התדריך ביטל את הקישור." : sh ? "תוקף הקישור הסתיים." : "לא מצאנו תדריך בקישור הזה."} אפשר לבקש ממנו קישור חדש, או לסרוק את הכתובת בעצמכם.</p>
        <p><Link className="btn" href="/">לסריקת כתובת</Link></p>
      </main>
    );
  }
  return <ReportView r={sh.snapshot} mode="shared" share={{ createdAt: sh.createdAt, expiresAt: sh.expiresAt }} />;
}
