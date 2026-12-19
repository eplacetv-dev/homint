import { Nav } from "@/components/brand";

export default function NotFound() {
  return (
    <>
      <Nav />
      <main id="main" className="grid-bg" style={{ minHeight: "80vh", display: "grid", placeItems: "center", padding: 20 }}>
        <div className="panel stack" style={{ "--gap": "14px", maxWidth: 520, textAlign: "center", alignItems: "center" } as React.CSSProperties}>
          <span className="eyebrow">404 · מטרה לא אותרה</span>
          <h1 style={{ fontSize: 28 }}>הדף או התדריך לא נמצאו</h1>
          <p className="soft">ייתכן שהקישור שגוי. אפשר לסרוק את הנכס מחדש — זה לוקח 30 שניות.</p>
          <a href="/#scan" className="btn">סריקה חדשה</a>
        </div>
      </main>
    </>
  );
}
