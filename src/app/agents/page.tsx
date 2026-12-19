import type { Metadata } from "next";
import Link from "next/link";
import { Footer, Nav } from "@/components/brand";

export const metadata: Metadata = { title: "לסוכני נדל\"ן · הומינט", description: "תדריך נכס ממותג עם הלוגו שלכם, מנתוני אמת של המדינה, לכל פגישה עם קונה." };

export default function AgentsPage() {
  return (
    <>
      <Nav />
      <main id="main" className="wrap page-narrow">
        <header className="page-head">
          <h1 className="display">תדריך עם השם שלכם, לכל קונה</h1>
          <p className="section-sub">קונים מגיעים לפגישה אחרי שקראו הכל באינטרנט. תנו להם תמונה מלאה של הנכס — תכנון, מחיר, סביבה, מיגון ופשיעה — מגובה ב-17 מאגרים רשמיים, עם הלוגו והטלפון שלכם בכל עמוד.</p>
        </header>

        <section className="stack" style={{ "--gap": "18px", marginBottom: 40 } as React.CSSProperties}>
          <h2 style={{ fontSize: 22 }}>שלוש דקות מכתובת ל-PDF</h2>
          <ol className="steps3">
            <li><b>מקלידים כתובת</b><p>הסריקה פונה למינהל התכנון, למשרדי הממשלה, למשטרה ולהלמ&quot;ס ומחזירה ציון והמלצה תוך שניות.</p></li>
            <li><b>מדביקים עסקאות מהרחוב</b><p>מעתיקים טבלה מאתר רשות המסים ומדביקים. התדריך מחשב שווי, טווח הצעה ונקודת עצירה — על עסקאות שאתם בחרתם.</p></li>
            <li><b>ממתגים ומייצאים</b><p>לוגו, שם המשרד, רישיון, &quot;הוכן עבור&quot; והערה אישית. יוצא PDF מעוצב עם תוכן עניינים, גרפים ומפות.</p></li>
          </ol>
        </section>

        <section className="notfree" style={{ marginBottom: 40 }}>
          <div><b>שקיפות מול הקונה</b><p>ליד כל ממצא מופיע המקור. אין &quot;לפי הערכתנו&quot; — יש קישור למאגר הרשמי. זה בונה אמון, ומקצר את הדרך לחתימה.</p></div>
          <div><b>שאלות לפני שהן עולות</b><p>תוכנית שמתחילה ליד הבית, אנטנה, ממ&quot;ד חסר — תדעו לפני הקונה ותגיעו מוכנים עם תשובה.</p></div>
          <div><b>בלי מנוי בשלב הזה</b><p>הסריקה והסיכום חינם. תדריך מלא ממותג — תשלום לתדריך, בלי התחייבות.</p></div>
        </section>

        <div className="row" style={{ "--gap": "10px" } as React.CSSProperties}>
          <Link href="/#scan" className="btn">סרקו נכס שאתם משווקים</Link>
          <a href="/api/sample" className="btn ghost">ראו תדריך לדוגמה</a>
          <Link href="/sources" className="btn ghost">מאיפה הנתונים</Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
