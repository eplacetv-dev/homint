import type { Metadata } from "next";
import Link from "next/link";
import { Footer, Nav } from "@/components/brand";
import { SCAN_SOURCES } from "@/lib/source-catalog";
import { SourceTable } from "./source-table";

export const metadata: Metadata = { title: "מקורות הנתונים · הומינט", description: "17 מקורות ציבוריים וחינמיים שהומינט בודק מול כל כתובת — עם בדיקת זמינות חיה." };

const GROUPS: [string, string][] = [["place", "איתור"], ["planning", "תכנון ובנייה"], ["life", "חיים בשכונה"], ["environment", "סביבה ובריאות"], ["security", "ביטחון"], ["market", "שוק"]];

export default function SourcesPage() {
  return (
    <>
      <Nav />
      <main id="main" className="wrap page-narrow">
        <header className="page-head">
          <h1 className="display">מאיפה מגיע כל מספר בתדריך</h1>
          <p className="section-sub">הומינט לא ממציא נתונים. כל ממצא בתדריך נשען על מאגר ציבורי של המדינה או על מאגר פתוח, ולידו מופיע המקור ותאריך האיסוף. כל המקורות כאן חינמיים ופתוחים — וכדי שלא תצטרכו להאמין לנו, העמוד הזה פונה אליהם עכשיו ומראה מי ענה.</p>
        </header>
        <SourceTable groups={GROUPS} sources={SCAN_SOURCES} />
        <section className="stack" style={{ "--gap": "12px", marginTop: 40 } as React.CSSProperties}>
          <h2 style={{ fontSize: 22 }}>מה לא נבדק אוטומטית, ולמה</h2>
          <div className="notfree">
            <div><b>עסקאות נדל&quot;ן (רשות המסים)</b><p>המאגר באתר nadlan.gov.il מוגן ב-reCAPTCHA, ואנחנו לא עוקפים הגנות. בתדריך יש עורך שמדביקים אליו את טבלת העסקאות בלחיצה — והחישוב נעשה על עסקאות אמת שבחרתם.</p></div>
            <div><b>נסח טאבו ורישום</b><p>בעלות, משכנתאות, עיקולים והערות אזהרה מופיעים רק בנסח הרשמי (כ-20 ₪). התדריך מסביר איך מזמינים ומה לבדוק בו.</p></div>
            <div><b>היתרים וחריגות בנייה</b><p>תיק הבניין נמצא בעירייה ואין לו מאגר ארצי פתוח. הוא מופיע ברשימת המסמכים שכדאי להשיג.</p></div>
          </div>
          <p className="muted" style={{ fontSize: 14 }}>רוצים לראות את זה על כתובת אמיתית? <Link href="/#scan">הריצו סריקה</Link> ותראו כל מקור עונה בזמן אמת.</p>
        </section>
      </main>
      <Footer />
    </>
  );
}
