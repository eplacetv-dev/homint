import type { Metadata } from "next";
import { Footer, Nav } from "@/components/brand";
import { Compare } from "./compare";

export const metadata: Metadata = { title: "השוואת נכסים · הומינט", robots: { index: false } };

export default function ComparePage() {
  return (
    <>
      <Nav />
      <main id="main" className="wrap" style={{ padding: "28px 20px 80px", maxWidth: 1200 }}>
        <header className="page-head">
          <h1 className="display">השוואת נכסים</h1>
          <p className="section-sub">עד חמישה נכסים זה לצד זה: מחיר, עלות חודשית, חינוך, תחבורה, מיגון, תכנון, איכות המידע והמשימות שנשארו לכם.</p>
        </header>
        <Compare />
      </main>
      <Footer />
    </>
  );
}
