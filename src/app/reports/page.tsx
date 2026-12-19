import type { Metadata } from "next";
import { Footer, Nav } from "@/components/brand";
import { MyReports } from "./my-reports";

export const metadata: Metadata = { title: "התדריכים שלי · הומינט" };

export default function ReportsPage() {
  return (
    <>
      <Nav />
      <main id="main" className="wrap page-narrow">
        <header className="page-head">
          <h1 className="display">התדריכים שלי</h1>
          <p className="section-sub">התדריכים שהפקתם בדפדפן הזה. הרשימה נשמרת רק אצלכם במכשיר — אנחנו לא מחייבים הרשמה.</p>
        </header>
        <MyReports />
      </main>
      <Footer />
    </>
  );
}
